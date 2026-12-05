import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import multer from 'multer';
import path from 'node:path';
import { env } from '../config/env.js';
import {
  SUPPORTED_AUDIO_MIME_TYPES,
  SUPPORTED_IMAGE_MIME_TYPES,
} from '../types/civic.js';

function normalizeMime(mime: string): string {
  return mime.split(';')[0].trim().toLowerCase();
}

export function isSupportedImageMime(mime: string): boolean {
  return (SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(
    normalizeMime(mime),
  );
}

export function isSupportedAudioMime(mime: string): boolean {
  return (SUPPORTED_AUDIO_MIME_TYPES as readonly string[]).includes(
    normalizeMime(mime),
  );
}

// Memory storage for AI pre-analysis endpoints (no orphaned temp files)
export const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 2,
  },
  fileFilter: (_req, file, cb) => {
    const mime = normalizeMime(file.mimetype);
    if (file.fieldname === 'image') {
      if (!isSupportedImageMime(mime)) {
        cb(
          new Error(
            `Unsupported image type "${mime}". Allowed: ${SUPPORTED_IMAGE_MIME_TYPES.join(', ')}`,
          ),
        );
        return;
      }
      cb(null, true);
      return;
    }
    if (file.fieldname === 'audio') {
      if (!isSupportedAudioMime(mime)) {
        cb(
          new Error(
            `Unsupported audio type "${mime}". Allowed: ${SUPPORTED_AUDIO_MIME_TYPES.join(', ')}`,
          ),
        );
        return;
      }
      cb(null, true);
      return;
    }
    cb(new Error(`Unexpected upload field "${file.fieldname}"`));
  },
});

// Disk storage for finalized complaint submissions
const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(env.uploadDir, { recursive: true });
    cb(null, env.uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeExt =
      path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '') ||
      (file.fieldname === 'image' ? '.jpg' : '.webm');
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${file.fieldname}-${unique}${safeExt}`);
  },
});

export const diskUpload = multer({
  storage: diskStorage,
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 2,
  },
  fileFilter: (_req, file, cb) => {
    const mime = normalizeMime(file.mimetype);
    if (file.fieldname === 'image' && isSupportedImageMime(mime)) {
      cb(null, true);
      return;
    }
    if (file.fieldname === 'audio' && isSupportedAudioMime(mime)) {
      cb(null, true);
      return;
    }
    cb(new Error(`Unsupported file type "${mime}" for field "${file.fieldname}"`));
  },
});

export function handleUploadErrors(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!err) {
    next();
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: `Uploaded file exceeds the ${env.maxFileSizeMb} MB limit.`,
        code: 'FILE_TOO_LARGE',
      });
      return;
    }
    res.status(400).json({
      error: `Upload error: ${err.message}`,
      code: 'UPLOAD_ERROR',
    });
    return;
  }

  if (err instanceof Error) {
    res.status(400).json({
      error: err.message,
      code: 'INVALID_FILE',
    });
    return;
  }

  next(err);
}
