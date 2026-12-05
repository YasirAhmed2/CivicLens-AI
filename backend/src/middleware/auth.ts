import type { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import type { AccountStatus, AuthUser, UserRole } from '../types/civic.js';

export const SESSION_COOKIE_NAME = 'civiclens_session';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionTokenHash?: string;
    }
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createUserSession(
  userId: number,
  rememberMe: boolean,
): { rawToken: string; expiresAt: Date } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const ttlMs = rememberMe
    ? env.sessionRememberDays * 24 * 60 * 60 * 1000
    : env.sessionTtlHours * 60 * 60 * 1000;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);

  const db = getDb();
  // Clean up expired sessions opportunistically
  db.prepare('DELETE FROM user_sessions WHERE expires_at <= ?').run(
    now.toISOString(),
  );

  db.prepare(
    `INSERT INTO user_sessions (user_id, token_hash, remember_me, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(
    userId,
    tokenHash,
    rememberMe ? 1 : 0,
    expiresAt.toISOString(),
    now.toISOString(),
  );

  return { rawToken, expiresAt };
}

export function setSessionCookie(
  res: Response,
  rawToken: string,
  expiresAt: Date,
  rememberMe: boolean,
): void {
  const maxAge = Math.max(1000, expiresAt.getTime() - Date.now());
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
    ...(rememberMe ? { maxAge } : {}),
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
  });
}

export function revokeSessionByToken(rawToken: string | undefined): void {
  if (!rawToken) return;
  const db = getDb();
  db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(
    hashSessionToken(rawToken),
  );
}

/**
 * Verifies Origin / Referer on cookie-authenticated state-changing requests
 * to mitigate cross-site request forgery when browsers include cookies.
 */
export function verifySameOriginForCookies(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Non-browser clients / same-origin proxy requests without Origin header
    next();
    return;
  }

  const allowedOrigins = new Set(
    env.corsOrigin.split(',').map((o) => o.trim().replace(/\/$/, '')),
  );
  // Also permit same-host backend origin in local dev
  const host = req.headers.host;
  if (host) {
    allowedOrigins.add(`http://${host}`);
    allowedOrigins.add(`https://${host}`);
  }

  const normalizedOrigin = origin.trim().replace(/\/$/, '');
  if (!allowedOrigins.has(normalizedOrigin)) {
    res.status(403).json({
      error: 'Cross-origin request rejected by CSRF origin policy.',
      code: 'CSRF_ORIGIN_MISMATCH',
    });
    return;
  }

  next();
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxAttempts: number;
  message: string;
}) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const emailPart =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const key = `${ip}:${emailPart}`;
    const now = Date.now();

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxAttempts) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: options.message,
        code: 'RATE_LIMITED',
        retry_after_seconds: retryAfterSec,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];

  if (!rawToken) {
    res.status(401).json({
      error: 'Authentication required. Please sign in.',
      code: 'UNAUTHENTICATED',
    });
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         s.expires_at,
         u.id, u.full_name, u.email, u.role, u.account_status, u.created_at, u.updated_at
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash) as
    | {
        expires_at: string;
        id: number;
        full_name: string;
        email: string;
        role: UserRole;
        account_status: AccountStatus;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!row) {
    clearSessionCookie(res);
    res.status(401).json({
      error: 'Session is invalid or expired. Please sign in again.',
      code: 'INVALID_SESSION',
    });
    return;
  }

  if (Date.parse(row.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(tokenHash);
    clearSessionCookie(res);
    res.status(401).json({
      error: 'Your session has expired. Please sign in again.',
      code: 'SESSION_EXPIRED',
    });
    return;
  }

  if (row.account_status !== 'active') {
    res.status(403).json({
      error: 'Your account is suspended. Contact system administration.',
      code: 'ACCOUNT_SUSPENDED',
    });
    return;
  }

  req.user = {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    account_status: row.account_status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  req.sessionTokenHash = tokenHash;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Authentication required.',
        code: 'UNAUTHENTICATED',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access forbidden. Required role: ${allowedRoles.join(' or ')}.`,
        code: 'FORBIDDEN',
      });
      return;
    }

    next();
  };
}

export const requireAdmin = requireRole('ADMIN');
export const requireCitizen = requireRole('CITIZEN');
