import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import { env, isGeminiConfigured } from '../config/env.js';
import { getDb } from '../db/database.js';

export type SimilarityMethod = 'gemini_embedding' | 'lexical_fallback';

function hashText(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 24);
}

export function normalizeComplaintEmbeddingText(
  title: string,
  description: string,
  category?: string,
): string {
  return [
    category ? `Category: ${category}` : '',
    `Title: ${title.trim()}`,
    `Description: ${description.trim()}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, dot / denom));
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function computeLexicalCosineSimilarity(
  textA: string,
  textB: string,
): number {
  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const buildFreq = (tokens: string[]) => {
    const map = new Map<string, number>();
    for (let i = 0; i < tokens.length; i += 1) {
      map.set(tokens[i], (map.get(tokens[i]) ?? 0) + 1);
      if (i + 1 < tokens.length) {
        const bigram = `${tokens[i]}_${tokens[i + 1]}`;
        map.set(bigram, (map.get(bigram) ?? 0) + 1.2);
      }
    }
    return map;
  };

  const freqA = buildFreq(tokensA);
  const freqB = buildFreq(tokensB);

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [k, va] of freqA.entries()) {
    normA += va * va;
    const vb = freqB.get(k);
    if (vb) dot += va * vb;
  }
  for (const vb of freqB.values()) {
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : Math.max(0, Math.min(1, dot / denom));
}

async function fetchGeminiEmbedding(text: string): Promise<number[] | null> {
  if (!isGeminiConfigured()) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(env.aiTimeoutMs, 15000));
  try {
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const res = await ai.models.embedContent({
      model: env.geminiEmbeddingModel,
      contents: text,
      config: { abortSignal: controller.signal },
    });
    const values = res.embeddings?.[0]?.values;
    if (Array.isArray(values) && values.length > 0) {
      return values;
    }
    return null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Embedding request failed';
    console.warn(`[EmbeddingService] Gemini embedContent fallback: ${msg}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getOrCreateComplaintEmbedding(
  complaintId: number,
  text: string,
): Promise<number[] | null> {
  const db = getDb();
  const contentHash = hashText(text);

  const cached = db
    .prepare(
      `SELECT model, content_hash, embedding_json
       FROM complaint_embeddings
       WHERE complaint_id = ?`,
    )
    .get(complaintId) as
    | { model: string; content_hash: string; embedding_json: string }
    | undefined;

  if (
    cached &&
    cached.content_hash === contentHash &&
    cached.model === env.geminiEmbeddingModel
  ) {
    try {
      const vec = JSON.parse(cached.embedding_json) as number[];
      if (Array.isArray(vec) && vec.length > 0) return vec;
    } catch {
      // Regenerate below
    }
  }

  const vec = await fetchGeminiEmbedding(text);
  if (!vec) return null;

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO complaint_embeddings (
      complaint_id, model, content_hash, embedding_json, dimensions, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(complaint_id) DO UPDATE SET
      model = excluded.model,
      content_hash = excluded.content_hash,
      embedding_json = excluded.embedding_json,
      dimensions = excluded.dimensions,
      updated_at = excluded.updated_at`,
  ).run(
    complaintId,
    env.geminiEmbeddingModel,
    contentHash,
    JSON.stringify(vec),
    vec.length,
    now,
    now,
  );

  return vec;
}

export async function generateQueryEmbedding(
  text: string,
): Promise<number[] | null> {
  return fetchGeminiEmbedding(text);
}
