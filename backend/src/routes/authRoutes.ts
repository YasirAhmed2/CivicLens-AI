import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb, recordAuditLog } from '../db/database.js';
import {
  clearSessionCookie,
  createRateLimiter,
  createUserSession,
  parseCookies,
  requireAuth,
  revokeSessionByToken,
  SESSION_COOKIE_NAME,
  setSessionCookie,
} from '../middleware/auth.js';
import type { AccountStatus, AuthUser, UserRole } from '../types/civic.js';

export const authRouter = Router();

const RegisterSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120),
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address')
      .max(180)
      .toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirm_password: z.string(),
    // Explicitly reject any attempt to request/escalate role via public signup
    role: z.unknown().optional(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

const LoginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
  remember_me: z.boolean().optional().default(false),
});

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  message:
    'Too many authentication attempts. Please wait a few minutes and try again.',
});

function toPublicUser(row: {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}): AuthUser {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    account_status: row.account_status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

authRouter.post('/register', authRateLimiter, async (req: Request, res: Response) => {
  if (req.body && req.body.role !== undefined) {
    res.status(403).json({
      error:
        'Public registration cannot assign or modify account roles. All public accounts receive CITIZEN role.',
      code: 'ROLE_ASSIGNMENT_FORBIDDEN',
    });
    return;
  }

  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid registration data.',
      issues: parsed.error.issues,
    });
    return;
  }

  const { full_name, email, password } = parsed.data;
  const db = getDb();

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(email) as { id: number } | undefined;

  if (existing) {
    res.status(409).json({
      error: 'An account with this email address already exists.',
      code: 'EMAIL_EXISTS',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date().toISOString();

  // Always enforce CITIZEN role server-side
  const result = db
    .prepare(
      `INSERT INTO users (
        full_name, email, password_hash, role, account_status, created_at, updated_at
      ) VALUES (?, ?, ?, 'CITIZEN', 'active', ?, ?)`,
    )
    .run(full_name, email, passwordHash, now, now);

  const userId = Number(result.lastInsertRowid);
  const createdRow = db
    .prepare(
      'SELECT id, full_name, email, role, account_status, created_at, updated_at FROM users WHERE id = ?',
    )
    .get(userId) as {
    id: number;
    full_name: string;
    email: string;
    role: UserRole;
    account_status: AccountStatus;
    created_at: string;
    updated_at: string;
  };

  const session = createUserSession(userId, false);
  setSessionCookie(res, session.rawToken, session.expiresAt, false);

  recordAuditLog({
    complaintId: null,
    actionType: 'CITIZEN_REGISTERED',
    actorType: 'citizen',
    summary: `New CITIZEN account registered (${email}).`,
  });

  res.status(201).json({ user: toPublicUser(createdRow) });
});

authRouter.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid login credentials.',
      issues: parsed.error.issues,
    });
    return;
  }

  const { email, password, remember_me } = parsed.data;
  const db = getDb();

  const userRow = db
    .prepare(
      `SELECT id, full_name, email, password_hash, role, account_status, created_at, updated_at
       FROM users WHERE email = ?`,
    )
    .get(email) as
    | {
        id: number;
        full_name: string;
        email: string;
        password_hash: string;
        role: UserRole;
        account_status: AccountStatus;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!userRow) {
    res.status(401).json({
      error: 'Invalid email or password.',
      code: 'INVALID_CREDENTIALS',
    });
    return;
  }

  const passwordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!passwordValid) {
    res.status(401).json({
      error: 'Invalid email or password.',
      code: 'INVALID_CREDENTIALS',
    });
    return;
  }

  if (userRow.account_status !== 'active') {
    res.status(403).json({
      error: 'Account is suspended. Contact municipal administration.',
      code: 'ACCOUNT_SUSPENDED',
    });
    return;
  }

  const session = createUserSession(userRow.id, remember_me);
  setSessionCookie(res, session.rawToken, session.expiresAt, remember_me);

  res.json({ user: toPublicUser(userRow) });
});

authRouter.post('/logout', (req: Request, res: Response) => {
  const cookies = parseCookies(req.headers.cookie);
  revokeSessionByToken(cookies[SESSION_COOKIE_NAME]);
  clearSessionCookie(res);
  res.json({ logged_out: true });
});

authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.user });
});
