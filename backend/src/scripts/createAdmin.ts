import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb } from '../db/database.js';

const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

const AdminInputSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  name: z.string().trim().min(2, 'Full name is required').max(120),
  password: PasswordSchema,
});

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--') && i + 1 < argv.length) {
      out[arg.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const parsed = AdminInputSchema.safeParse({
    email: args.email,
    name: args.name || 'CivicLens Administrator',
    password: args.password,
  });

  if (!parsed.success) {
    console.error('Invalid admin arguments:');
    for (const issue of parsed.error.issues) {
      console.error(` - ${issue.path.join('.')}: ${issue.message}`);
    }
    console.error(
      '\nUsage: npm run create-admin -- --email admin@city.gov --name "City Admin" --password "StrongPassword123"',
    );
    process.exit(1);
  }

  const { email, name, password } = parsed.data;
  const db = getDb();
  const existing = db
    .prepare('SELECT id, role FROM users WHERE email = ?')
    .get(email) as { id: number; role: string } | undefined;

  if (existing) {
    console.error(
      `Account already exists for ${email} (role=${existing.role}). Refusing to overwrite via CLI.`,
    );
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO users (
        full_name, email, password_hash, role, account_status, created_at, updated_at
      ) VALUES (?, ?, ?, 'ADMIN', 'active', ?, ?)`,
    )
    .run(name, email, passwordHash, now, now);

  console.info(
    `Created ADMIN account id=${res.lastInsertRowid} for ${email}.`,
  );
}

main().catch((err) => {
  console.error('Failed to provision admin:', err);
  process.exit(1);
});
