import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import { env, isGeminiConfigured } from './config/env.js';
import { getDb } from './db/database.js';
import {
  initializeDefaultSettings,
  initializeDepartmentRules,
  seedSampleDataIfEmpty,
} from './db/seed.js';
import { aiRouter } from './routes/aiRoutes.js';
import { automationRouter } from './routes/automationRoutes.js';
import { complaintRouter } from './routes/complaintRoutes.js';
import { dashboardRouter } from './routes/dashboardRoutes.js';
import { intelligenceRouter } from './routes/intelligenceRoutes.js';
import { settingsRouter } from './routes/settingsRoutes.js';

const app = express();

app.use(
  cors({
    origin: env.corsOrigin.split(',').map((o) => o.trim()),
  }),
);
app.use(express.json({ limit: '2mb' }));

fs.mkdirSync(env.uploadDir, { recursive: true });
app.use('/uploads', express.static(env.uploadDir));

// Initialize SQLite schema, department rules, and clearly labeled sample data
getDb();
initializeDefaultSettings();
initializeDepartmentRules();
const seededCount = seedSampleDataIfEmpty();
if (seededCount > 0) {
  console.info(
    `[Database] Seeded ${seededCount} clearly labeled sample civic complaints.`,
  );
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'CivicLens AI API',
    gemini_configured: isGeminiConfigured(),
    gemini_model: env.geminiModel,
    gemini_embedding_model: env.geminiEmbeddingModel,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/ai', aiRouter);
app.use('/api/automation', automationRouter);
app.use('/api/complaints', complaintRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/intelligence', intelligenceRouter);
app.use('/api/settings', settingsRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(env.port, () => {
  console.info(
    `CivicLens AI backend listening on http://localhost:${env.port} (Gemini configured: ${isGeminiConfigured()}, model: ${env.geminiModel})`,
  );
});
