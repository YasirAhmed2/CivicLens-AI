import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { buildDatabaseContextSummary } from '../db/database.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { handleUploadErrors, memoryUpload } from '../middleware/upload.js';
import {
  AssistantChatSchema,
  CivicCategorySchema,
} from '../schemas/aiSchemas.js';
import {
  analyzeAudioEvidence,
  analyzeFullComplaint,
  analyzeImageEvidence,
  askCivicAssistant,
  GeminiServiceError,
  generateCivicIntelligenceBrief,
  getAiHealthStatus,
  IrrelevantImageError,
} from '../services/geminiService.js';

export const aiRouter = Router();

const TextContextSchema = z.object({
  description: z.string().trim().max(4000).optional(),
  location: z.string().trim().max(300).optional(),
  category: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === '' ? undefined : val))
    .pipe(CivicCategorySchema.optional()),
});

function sendAiError(res: Response, err: unknown): void {
  if (err instanceof IrrelevantImageError) {
    res.status(422).json({
      error: err.message,
      code: err.code,
      rejection: err.rejection,
    });
    return;
  }
  if (err instanceof GeminiServiceError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Unexpected AI service error';
  res.status(500).json({ error: msg, code: 'INTERNAL_AI_ERROR' });
}

function normalizeMime(mime: string): string {
  return mime.split(';')[0].trim().toLowerCase();
}

aiRouter.get('/health', requireAuth, async (req: Request, res: Response) => {
  try {
    const probe = req.query.probe === 'true';
    const health = await getAiHealthStatus(probe);
    res.json(health);
  } catch (err) {
    sendAiError(res, err);
  }
});

aiRouter.post(
  '/analyze-image',
  requireAuth,
  memoryUpload.single('image'),
  handleUploadErrors,
  async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({
          error: 'An image file (field name "image") is required.',
          code: 'MISSING_IMAGE',
        });
        return;
      }

      const parsedBody = TextContextSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Invalid metadata fields.',
          issues: parsedBody.error.issues,
        });
        return;
      }

      const analysis = await analyzeImageEvidence({
        buffer: req.file.buffer,
        mimeType: normalizeMime(req.file.mimetype),
        description: parsedBody.data.description,
        location: parsedBody.data.location,
        categoryHint: parsedBody.data.category,
      });

      res.json({ analysis });
    } catch (err) {
      sendAiError(res, err);
    }
  },
);

aiRouter.post(
  '/analyze-audio',
  requireAuth,
  memoryUpload.single('audio'),
  handleUploadErrors,
  async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({
          error: 'An audio file (field name "audio") is required.',
          code: 'MISSING_AUDIO',
        });
        return;
      }

      const parsedBody = TextContextSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Invalid metadata fields.',
          issues: parsedBody.error.issues,
        });
        return;
      }

      const audioExtraction = await analyzeAudioEvidence({
        buffer: req.file.buffer,
        mimeType: normalizeMime(req.file.mimetype),
        description: parsedBody.data.description,
        location: parsedBody.data.location,
      });

      res.json({ audio_extraction: audioExtraction });
    } catch (err) {
      sendAiError(res, err);
    }
  },
);

aiRouter.post(
  '/analyze-complaint',
  requireAuth,
  memoryUpload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'audio', maxCount: 1 },
  ]),
  handleUploadErrors,
  async (req: Request, res: Response) => {
    try {
      const parsedBody = TextContextSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Invalid complaint context fields.',
          issues: parsedBody.error.issues,
        });
        return;
      }

      const files = req.files as
        | Record<string, Express.Multer.File[]>
        | undefined;
      const image = files?.image?.[0];
      const audio = files?.audio?.[0];

      const analysis = await analyzeFullComplaint({
        imageFile: image
          ? { buffer: image.buffer, mimeType: normalizeMime(image.mimetype) }
          : null,
        audioFile: audio
          ? { buffer: audio.buffer, mimeType: normalizeMime(audio.mimetype) }
          : null,
        description: parsedBody.data.description,
        location: parsedBody.data.location,
        categoryHint: parsedBody.data.category,
      });

      res.json({ analysis });
    } catch (err) {
      sendAiError(res, err);
    }
  },
);

aiRouter.post(
  '/intelligence-brief',
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
  try {
    const includeSample = req.body?.includeSample !== false;
    const contextSummary = buildDatabaseContextSummary(includeSample);
    const result = await generateCivicIntelligenceBrief(contextSummary);
    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});

aiRouter.post(
  '/assistant',
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
  try {
    const parsed = AssistantChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid assistant request payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const result = await askCivicAssistant({
      message: parsed.data.message,
      history: parsed.data.history,
      includeSample: parsed.data.includeSample,
    });
    res.json(result);
  } catch (err) {
    sendAiError(res, err);
  }
});
