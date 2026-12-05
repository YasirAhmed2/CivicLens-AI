import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  GEMINI_EMBEDDING_MODEL: z
    .string()
    .trim()
    .min(1)
    .default('gemini-embedding-001'),
  DUPLICATE_SIMILARITY_THRESHOLD: z.coerce
    .number()
    .min(0.4)
    .max(0.99)
    .default(0.75),
  DUPLICATE_GEO_RADIUS_KM: z.coerce.number().min(0.1).max(50).default(1.5),
  AI_TIMEOUT_MS: z.coerce.number().int().min(3000).max(120000).default(45000),
  MAX_FILE_SIZE_MB: z.coerce.number().min(1).max(50).default(10),
  DATABASE_PATH: z.string().trim().min(1).default('./data/civiclens.db'),
  UPLOAD_DIR: z.string().trim().min(1).default('./uploads'),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.issues);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  port: raw.PORT,
  corsOrigin: raw.CORS_ORIGIN,
  geminiApiKey: raw.GEMINI_API_KEY,
  geminiModel: raw.GEMINI_MODEL,
  geminiEmbeddingModel: raw.GEMINI_EMBEDDING_MODEL,
  duplicateSimilarityThreshold: raw.DUPLICATE_SIMILARITY_THRESHOLD,
  duplicateGeoRadiusKm: raw.DUPLICATE_GEO_RADIUS_KM,
  aiTimeoutMs: raw.AI_TIMEOUT_MS,
  maxFileSizeBytes: Math.round(raw.MAX_FILE_SIZE_MB * 1024 * 1024),
  maxFileSizeMb: raw.MAX_FILE_SIZE_MB,
  databasePath: path.resolve(process.cwd(), raw.DATABASE_PATH),
  uploadDir: path.resolve(process.cwd(), raw.UPLOAD_DIR),
};

export function isGeminiConfigured(): boolean {
  return Boolean(env.geminiApiKey && env.geminiApiKey.trim().length > 0);
}
