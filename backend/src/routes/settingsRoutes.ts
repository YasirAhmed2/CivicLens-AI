import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { env, isGeminiConfigured } from '../config/env.js';
import { getDb, getSetting, setSetting } from '../db/database.js';
import {
  clearSampleComplaints,
  insertSampleComplaints,
} from '../db/seed.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth, requireAdmin);

const UpdateSettingsSchema = z.object({
  show_sample_data: z.boolean().optional(),
  municipality_name: z.string().trim().min(2).max(120).optional(),
  sla_critical_hours: z.coerce.number().int().min(1).max(72).optional(),
  sla_high_hours: z.coerce.number().int().min(1).max(168).optional(),
  sla_medium_hours: z.coerce.number().int().min(1).max(720).optional(),
  duplicate_similarity_threshold: z.coerce.number().min(0.4).max(0.99).optional(),
});

function buildSettingsPayload() {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
         COUNT(*) as total,
         SUM(CASE WHEN is_sample = 1 THEN 1 ELSE 0 END) as sample_count,
         SUM(CASE WHEN is_sample = 0 THEN 1 ELSE 0 END) as real_count
       FROM complaints`,
    )
    .get() as {
    total: number;
    sample_count: number | null;
    real_count: number | null;
  };

  return {
    show_sample_data: getSetting('show_sample_data', 'true') === 'true',
    municipality_name: getSetting(
      'municipality_name',
      'Metro Civic Operations Center',
    ),
    sla_critical_hours: Number(getSetting('sla_critical_hours', '6')),
    sla_high_hours: Number(getSetting('sla_high_hours', '24')),
    sla_medium_hours: Number(getSetting('sla_medium_hours', '72')),
    duplicate_similarity_threshold: Number(
      getSetting(
        'duplicate_similarity_threshold',
        String(env.duplicateSimilarityThreshold),
      ),
    ),
    ai_runtime: {
      gemini_configured: isGeminiConfigured(),
      gemini_model: env.geminiModel,
      gemini_embedding_model: env.geminiEmbeddingModel,
      ai_timeout_ms: env.aiTimeoutMs,
      max_file_size_mb: env.maxFileSizeMb,
    },
    database_stats: {
      total_records: counts.total,
      sample_records: counts.sample_count ?? 0,
      real_records: counts.real_count ?? 0,
    },
  };
}

settingsRouter.get('/', (_req: Request, res: Response) => {
  res.json(buildSettingsPayload());
});

settingsRouter.patch('/', (req: Request, res: Response) => {
  const parsed = UpdateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid settings update.',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  if (d.show_sample_data !== undefined) {
    setSetting('show_sample_data', String(d.show_sample_data));
  }
  if (d.municipality_name !== undefined) {
    setSetting('municipality_name', d.municipality_name);
  }
  if (d.sla_critical_hours !== undefined) {
    setSetting('sla_critical_hours', String(d.sla_critical_hours));
  }
  if (d.sla_high_hours !== undefined) {
    setSetting('sla_high_hours', String(d.sla_high_hours));
  }
  if (d.sla_medium_hours !== undefined) {
    setSetting('sla_medium_hours', String(d.sla_medium_hours));
  }
  if (d.duplicate_similarity_threshold !== undefined) {
    setSetting(
      'duplicate_similarity_threshold',
      String(d.duplicate_similarity_threshold),
    );
  }

  res.json(buildSettingsPayload());
});

settingsRouter.post('/sample-data/reset', (_req: Request, res: Response) => {
  clearSampleComplaints();
  const inserted = insertSampleComplaints();
  res.json({
    restored_count: inserted,
    settings: buildSettingsPayload(),
  });
});

settingsRouter.delete('/sample-data', (_req: Request, res: Response) => {
  const deleted = clearSampleComplaints();
  res.json({
    deleted_count: deleted,
    settings: buildSettingsPayload(),
  });
});
