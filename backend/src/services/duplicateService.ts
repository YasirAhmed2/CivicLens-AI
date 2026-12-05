import { env } from '../config/env.js';
import {
  getDb,
  getSetting,
  recordAuditLog,
  type RawComplaintRow,
} from '../db/database.js';
import type {
  ComplaintStatus,
  DuplicateCandidate,
  DuplicateLinkStatus,
  SeverityLevel,
} from '../types/civic.js';
import {
  computeLexicalCosineSimilarity,
  cosineSimilarity,
  generateQueryEmbedding,
  getOrCreateComplaintEmbedding,
  normalizeComplaintEmbeddingText,
  type SimilarityMethod,
} from './embeddingService.js';

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(3));
}

export function getConfiguredSimilarityThreshold(): number {
  const raw = Number(
    getSetting(
      'duplicate_similarity_threshold',
      String(env.duplicateSimilarityThreshold),
    ),
  );
  if (Number.isFinite(raw) && raw >= 0.4 && raw <= 0.99) {
    return raw;
  }
  return env.duplicateSimilarityThreshold;
}

export interface DuplicateDetectionInput {
  complaintId?: number;
  title: string;
  description: string;
  category?: string;
  latitude?: number | null;
  longitude?: number | null;
  threshold?: number;
  includeSample?: boolean;
  persistLinks?: boolean;
}

export async function detectDuplicateCandidates(
  input: DuplicateDetectionInput,
): Promise<{
  threshold: number;
  method: SimilarityMethod;
  matches: DuplicateCandidate[];
}> {
  const db = getDb();
  const threshold = input.threshold ?? getConfiguredSimilarityThreshold();
  const includeSample = input.includeSample ?? true;

  const queryText = normalizeComplaintEmbeddingText(
    input.title,
    input.description,
    input.category,
  );

  const queryVector = input.complaintId
    ? await getOrCreateComplaintEmbedding(input.complaintId, queryText)
    : await generateQueryEmbedding(queryText);

  const whereParts: string[] = [];
  const params: unknown[] = [];
  if (input.complaintId) {
    whereParts.push('id != ?');
    params.push(input.complaintId);
  }
  if (!includeSample) {
    whereParts.push('is_sample = 0');
  }
  const whereSql =
    whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

  const candidates = db
    .prepare(
      `SELECT * FROM complaints ${whereSql} ORDER BY created_at DESC LIMIT 100`,
    )
    .all(...params) as RawComplaintRow[];

  let usedMethod: SimilarityMethod = queryVector
    ? 'gemini_embedding'
    : 'lexical_fallback';

  const scored: Array<{
    target: RawComplaintRow;
    similarityScore: number;
    textSimilarity: number;
    geoDistanceKm: number | null;
    categoryMatch: boolean;
    method: SimilarityMethod;
  }> = [];

  for (const target of candidates) {
    const targetText = normalizeComplaintEmbeddingText(
      target.title,
      target.description,
      target.category,
    );

    let textSim = 0;
    let rowMethod: SimilarityMethod = 'lexical_fallback';

    if (queryVector) {
      const targetVec = await getOrCreateComplaintEmbedding(target.id, targetText);
      if (targetVec && targetVec.length === queryVector.length) {
        textSim = cosineSimilarity(queryVector, targetVec);
        rowMethod = 'gemini_embedding';
      } else {
        textSim = computeLexicalCosineSimilarity(queryText, targetText);
        usedMethod = 'lexical_fallback';
      }
    } else {
      textSim = computeLexicalCosineSimilarity(queryText, targetText);
    }

    const categoryMatch = Boolean(
      input.category && input.category === target.category,
    );

    let geoDistanceKm: number | null = null;
    if (
      input.latitude !== null &&
      input.latitude !== undefined &&
      input.longitude !== null &&
      input.longitude !== undefined &&
      target.latitude !== null &&
      target.longitude !== null
    ) {
      geoDistanceKm = haversineDistanceKm(
        input.latitude,
        input.longitude,
        target.latitude,
        target.longitude,
      );
    }

    // Combined transparent score: semantic similarity + category + geo proximity
    let combined = textSim;
    if (categoryMatch) combined += 0.04;
    if (geoDistanceKm !== null) {
      if (geoDistanceKm <= 0.5) {
        combined += 0.06;
      } else if (geoDistanceKm <= env.duplicateGeoRadiusKm) {
        combined += 0.03;
      } else if (geoDistanceKm > 10) {
        combined -= 0.08;
      }
    }
    combined = Math.max(0, Math.min(1, Number(combined.toFixed(4))));

    if (combined >= threshold) {
      scored.push({
        target,
        similarityScore: combined,
        textSimilarity: Number(textSim.toFixed(4)),
        geoDistanceKm,
        categoryMatch,
        method: rowMethod,
      });
    }
  }

  scored.sort((a, b) => b.similarityScore - a.similarityScore);
  const topScored = scored.slice(0, 8);

  if (input.complaintId && input.persistLinks !== false && topScored.length > 0) {
    const now = new Date().toISOString();
    const upsertStmt = db.prepare(`
      INSERT INTO duplicate_links (
        source_complaint_id, target_complaint_id, similarity_score, text_similarity,
        geo_distance_km, category_match, embedding_method, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
      ON CONFLICT(source_complaint_id, target_complaint_id) DO UPDATE SET
        similarity_score = excluded.similarity_score,
        text_similarity = excluded.text_similarity,
        geo_distance_km = excluded.geo_distance_km,
        category_match = excluded.category_match,
        embedding_method = excluded.embedding_method,
        updated_at = excluded.updated_at
    `);

    const tx = db.transaction(() => {
      for (const item of topScored) {
        upsertStmt.run(
          input.complaintId,
          item.target.id,
          item.similarityScore,
          item.textSimilarity,
          item.geoDistanceKm,
          item.categoryMatch ? 1 : 0,
          item.method,
          now,
          now,
        );
      }
    });
    tx();

    recordAuditLog({
      complaintId: input.complaintId,
      actionType: 'DUPLICATE_SCAN',
      actorType: 'ai',
      summary: `Detected ${topScored.length} potential duplicate candidate(s) above threshold ${Math.round(threshold * 100)}%.`,
      details: {
        threshold,
        method: usedMethod,
        candidate_ticket_ids: topScored.map((s) => s.target.ticket_id),
      },
    });
  }

  if (input.complaintId) {
    return {
      threshold,
      method: usedMethod,
      matches: listDuplicateLinksForComplaint(input.complaintId),
    };
  }

  // Preview response when complaint is not yet persisted
  const now = new Date().toISOString();
  return {
    threshold,
    method: usedMethod,
    matches: topScored.map((item, idx) => ({
      id: idx + 1,
      source_complaint_id: 0,
      target_complaint_id: item.target.id,
      target_ticket_id: item.target.ticket_id,
      target_title: item.target.title,
      target_category: item.target.category,
      target_priority: item.target.priority as SeverityLevel,
      target_status: item.target.status as ComplaintStatus,
      target_location: item.target.location,
      target_is_sample: item.target.is_sample === 1,
      similarity_score: item.similarityScore,
      text_similarity: item.textSimilarity,
      geo_distance_km: item.geoDistanceKm,
      category_match: item.categoryMatch,
      embedding_method: item.method,
      status: 'pending',
      decided_by: null,
      decision_note: null,
      created_at: now,
      updated_at: now,
    })),
  };
}

export function listDuplicateLinksForComplaint(
  complaintId: number,
): DuplicateCandidate[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         dl.id, dl.source_complaint_id, dl.target_complaint_id,
         dl.similarity_score, dl.text_similarity, dl.geo_distance_km,
         dl.category_match, dl.embedding_method, dl.status,
         dl.decided_by, dl.decision_note, dl.created_at, dl.updated_at,
         c.ticket_id as target_ticket_id,
         c.title as target_title,
         c.category as target_category,
         c.priority as target_priority,
         c.status as target_status,
         c.location as target_location,
         c.is_sample as target_is_sample
       FROM duplicate_links dl
       JOIN complaints c ON c.id = dl.target_complaint_id
       WHERE dl.source_complaint_id = ?
       ORDER BY dl.similarity_score DESC`,
    )
    .all(complaintId) as Array<{
    id: number;
    source_complaint_id: number;
    target_complaint_id: number;
    similarity_score: number;
    text_similarity: number;
    geo_distance_km: number | null;
    category_match: number;
    embedding_method: 'gemini_embedding' | 'lexical_fallback';
    status: DuplicateLinkStatus;
    decided_by: string | null;
    decision_note: string | null;
    created_at: string;
    updated_at: string;
    target_ticket_id: string;
    target_title: string;
    target_category: string;
    target_priority: SeverityLevel;
    target_status: ComplaintStatus;
    target_location: string;
    target_is_sample: number;
  }>;

  return rows.map((r) => ({
    ...r,
    category_match: r.category_match === 1,
    target_is_sample: r.target_is_sample === 1,
  }));
}

export function resolveDuplicateLink(params: {
  linkId: number;
  status: Exclude<DuplicateLinkStatus, 'pending'>;
  decisionNote?: string;
  decidedBy?: string;
}): DuplicateCandidate | null {
  const db = getDb();
  const link = db
    .prepare(
      `SELECT dl.*, c.ticket_id as target_ticket_id
       FROM duplicate_links dl
       JOIN complaints c ON c.id = dl.target_complaint_id
       WHERE dl.id = ?`,
    )
    .get(params.linkId) as
    | {
        id: number;
        source_complaint_id: number;
        target_complaint_id: number;
        target_ticket_id: string;
      }
    | undefined;

  if (!link) return null;

  const now = new Date().toISOString();
  const decidedBy = params.decidedBy ?? 'Municipal Administrator';
  const note = params.decisionNote ?? '';

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE duplicate_links
       SET status = ?, decided_by = ?, decision_note = ?, updated_at = ?
       WHERE id = ?`,
    ).run(params.status, decidedBy, note, now, params.linkId);

    if (params.status === 'confirmed_duplicate') {
      db.prepare(
        `UPDATE complaints
         SET is_duplicate = 1, parent_complaint_id = ?, updated_at = ?
         WHERE id = ?`,
      ).run(link.target_complaint_id, now, link.source_complaint_id);
    } else if (params.status === 'linked_related') {
      db.prepare(
        `UPDATE complaints
         SET is_duplicate = 0, parent_complaint_id = ?, updated_at = ?
         WHERE id = ?`,
      ).run(link.target_complaint_id, now, link.source_complaint_id);
    } else if (params.status === 'dismissed') {
      db.prepare(
        `UPDATE complaints
         SET is_duplicate = 0,
             parent_complaint_id = CASE WHEN parent_complaint_id = ? THEN NULL ELSE parent_complaint_id END,
             updated_at = ?
         WHERE id = ?`,
      ).run(link.target_complaint_id, now, link.source_complaint_id);
    }

    const actionLabels: Record<Exclude<DuplicateLinkStatus, 'pending'>, string> = {
      confirmed_duplicate: `Administrator confirmed duplicate of ${link.target_ticket_id}.`,
      linked_related: `Administrator linked as related to ${link.target_ticket_id}.`,
      dismissed: `Administrator kept separate from ${link.target_ticket_id}.`,
    };

    recordAuditLog({
      complaintId: link.source_complaint_id,
      actionType: 'DUPLICATE_DECISION',
      actorType: 'admin',
      summary: actionLabels[params.status],
      details: {
        link_id: link.id,
        target_complaint_id: link.target_complaint_id,
        target_ticket_id: link.target_ticket_id,
        decision: params.status,
        note,
      },
    });
  });

  tx();

  const updatedList = listDuplicateLinksForComplaint(link.source_complaint_id);
  return updatedList.find((item) => item.id === params.linkId) ?? null;
}
