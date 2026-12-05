import { Router, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { env, isGeminiConfigured } from '../config/env.js';
import {
  generateNextTicketId,
  getDb,
  listAuditLogs,
  listComplaintEvidence,
  listStatusHistory,
  mapComplaintRow,
  recordAuditLog,
  recordStatusHistory,
  type RawComplaintRow,
} from '../db/database.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { diskUpload, handleUploadErrors } from '../middleware/upload.js';
import {
  ComplaintStatusSchema,
  CreateComplaintSchema,
  UpdateComplaintSchema,
} from '../schemas/aiSchemas.js';
import { createComplaintAutomationNotifications } from '../services/automationService.js';
import {
  detectDuplicateCandidates,
  listDuplicateLinksForComplaint,
} from '../services/duplicateService.js';
import {
  analyzeFullComplaint,
  analyzeImageEvidence,
  GeminiServiceError,
  IrrelevantImageError,
} from '../services/geminiService.js';
import {
  countRelatedLinks,
  evaluateIntelligentPriority,
} from '../services/priorityService.js';
import { recommendDepartmentForComplaint } from '../services/routingService.js';
import {
  CIVIC_CATEGORIES,
  DEPARTMENTS,
  PENDING_STATUSES,
  SEVERITY_LEVELS,
  type CivicCategory,
  type ComplaintStatus,
} from '../types/civic.js';

export const complaintRouter = Router();
complaintRouter.use(requireAuth);

const UpdateStatusSchema = z.object({
  status: ComplaintStatusSchema,
  reason: z.string().trim().max(1000).optional(),
  note: z.string().trim().max(1000).optional(),
  changed_by: z.string().trim().min(2).max(120).optional(),
});

function inferMimeFromExtension(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.webm': 'audio/webm',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/m4a',
    '.mp4': 'audio/mp4',
    '.aac': 'audio/aac',
  };
  return map[ext] ?? 'application/octet-stream';
}

complaintRouter.get('/stats', (req: Request, res: Response) => {
  const db = getDb();
  const user = req.user!;

  let rows: RawComplaintRow[];
  if (user.role === 'CITIZEN') {
    rows = db
      .prepare(
        `SELECT * FROM complaints
         WHERE user_id = ? AND is_sample = 0
         ORDER BY created_at DESC`,
      )
      .all(user.id) as RawComplaintRow[];
  } else {
    const includeSample = req.query.includeSample !== 'false';
    const where = includeSample ? '' : 'WHERE is_sample = 0';
    rows = db
      .prepare(`SELECT * FROM complaints ${where} ORDER BY created_at DESC`)
      .all() as RawComplaintRow[];
  }

  const complaints = rows.map(mapComplaintRow);

  const total = complaints.length;
  const realCount = complaints.filter((c) => !c.is_sample).length;
  const sampleCount = complaints.filter((c) => c.is_sample).length;
  const openCount = complaints.filter((c) =>
    (PENDING_STATUSES as readonly ComplaintStatus[]).includes(c.status),
  ).length;
  const criticalAndHighCount = complaints.filter(
    (c) => c.priority === 'Critical' || c.priority === 'High',
  ).length;
  const resolvedCount = complaints.filter(
    (c) => c.status === 'Resolved',
  ).length;

  const byCategory = CIVIC_CATEGORIES.map((category) => ({
    category,
    count: complaints.filter((c) => c.category === category).length,
  }));

  const byPriority = SEVERITY_LEVELS.map((priority) => ({
    priority,
    count: complaints.filter((c) => c.priority === priority).length,
  }));

  const byDepartment = DEPARTMENTS.map((department) => {
    const deptItems = complaints.filter((c) => c.department === department);
    return {
      department,
      total: deptItems.length,
      open: deptItems.filter((c) =>
        (PENDING_STATUSES as readonly ComplaintStatus[]).includes(c.status),
      ).length,
      resolved: deptItems.filter((c) => c.status === 'Resolved').length,
    };
  });

  const geoPoints = complaints
    .filter((c) => c.latitude !== null && c.longitude !== null)
    .map((c) => ({
      id: c.id,
      ticket_id: c.ticket_id,
      title: c.title,
      category: c.category,
      priority: c.priority,
      status: c.status,
      location: c.location,
      latitude: c.latitude as number,
      longitude: c.longitude as number,
      is_sample: c.is_sample,
    }));

  res.json({
    summary: {
      total,
      real_count: realCount,
      sample_count: sampleCount,
      open: openCount,
      critical_and_high: criticalAndHighCount,
      resolved: resolvedCount,
    },
    by_category: byCategory,
    by_priority: byPriority,
    by_department: byDepartment,
    recent_complaints: complaints.slice(0, 6),
    geo_points: geoPoints,
  });
});

complaintRouter.get('/', (req: Request, res: Response) => {
  const db = getDb();
  const user = req.user!;

  const search = String(req.query.search ?? '').trim().toLowerCase();
  const category = String(req.query.category ?? '').trim();
  const priority = String(req.query.priority ?? '').trim();
  const status = String(req.query.status ?? '').trim();
  const department = String(req.query.department ?? '').trim();
  const origin = String(req.query.origin ?? 'all').trim();

  const sortBy = String(req.query.sortBy ?? 'created_at').trim();
  const sortOrder =
    String(req.query.sortOrder ?? 'desc').toLowerCase() === 'asc'
      ? 'ASC'
      : 'DESC';

  const pageRaw = Number(req.query.page ?? 1);
  const pageSizeRaw = Number(req.query.pageSize ?? 50);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const pageSize =
    Number.isInteger(pageSizeRaw) && pageSizeRaw >= 1 && pageSizeRaw <= 200
      ? pageSizeRaw
      : 50;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (user.role === 'CITIZEN') {
    conditions.push('user_id = ?');
    params.push(user.id);
    conditions.push('is_sample = 0');
  } else {
    if (origin === 'real') {
      conditions.push('is_sample = 0');
    } else if (origin === 'sample') {
      conditions.push('is_sample = 1');
    }
  }

  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (priority && priority !== 'All') {
    conditions.push('priority = ?');
    params.push(priority);
  }
  if (status && status !== 'All') {
    conditions.push('status = ?');
    params.push(status);
  }
  if (department && department !== 'All') {
    conditions.push('department = ?');
    params.push(department);
  }
  if (search) {
    conditions.push(
      '(LOWER(ticket_id) LIKE ? OR LOWER(title) LIKE ? OR LOWER(location) LIKE ? OR LOWER(description) LIKE ?)',
    );
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }

  const whereSql =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const orderExprMap: Record<string, string> = {
    created_at: `created_at ${sortOrder}`,
    ticket_id: `ticket_id ${sortOrder}`,
    title: `LOWER(title) ${sortOrder}`,
    category: `category ${sortOrder}`,
    department: `department ${sortOrder}`,
    status: `status ${sortOrder}`,
    priority: `CASE priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 WHEN 'Low' THEN 4 ELSE 5 END ${sortOrder}`,
  };
  const orderSql = orderExprMap[sortBy] ?? `created_at ${sortOrder}`;

  const totalRow = db
    .prepare(`SELECT COUNT(*) as total FROM complaints ${whereSql}`)
    .get(...params) as { total: number };
  const total = totalRow?.total ?? 0;

  const offset = (page - 1) * pageSize;
  const rows = db
    .prepare(
      `SELECT * FROM complaints ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, offset) as RawComplaintRow[];

  const mapped = rows.map(mapComplaintRow).map((c) =>
    user.role === 'CITIZEN' ? { ...c, internal_notes: '' } : c,
  );

  res.json({
    complaints: mapped,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
});

complaintRouter.get('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const user = req.user!;
  const idParam = String(req.params.id);
  const row = (/^\d+$/.test(idParam)
    ? db.prepare('SELECT * FROM complaints WHERE id = ?').get(Number(idParam))
    : db.prepare('SELECT * FROM complaints WHERE ticket_id = ?').get(idParam)) as
    | RawComplaintRow
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Complaint record not found.' });
    return;
  }

  if (user.role === 'CITIZEN') {
    if (row.is_sample === 1 || row.user_id !== user.id) {
      res.status(403).json({
        error: 'Access forbidden. You can only inspect your own complaints.',
        code: 'FORBIDDEN_OWNERSHIP',
      });
      return;
    }
  }

  const mapped = mapComplaintRow(row);
  const routingRecommendation = recommendDepartmentForComplaint({
    category: mapped.category,
    description: mapped.description,
  });

  if (user.role === 'CITIZEN') {
    res.json({
      complaint: { ...mapped, internal_notes: '' },
      evidence: listComplaintEvidence(mapped.id),
      duplicate_candidates: [],
      routing_recommendation: routingRecommendation,
      status_history: listStatusHistory(mapped.id),
      audit_logs: [],
    });
    return;
  }

  res.json({
    complaint: mapped,
    evidence: listComplaintEvidence(mapped.id),
    duplicate_candidates: listDuplicateLinksForComplaint(mapped.id),
    routing_recommendation: routingRecommendation,
    status_history: listStatusHistory(mapped.id),
    audit_logs: listAuditLogs(mapped.id),
  });
});

function cleanupUploadedFiles(
  imageFile?: Express.Multer.File,
  audioFile?: Express.Multer.File,
): void {
  for (const f of [imageFile, audioFile]) {
    if (f?.path && fs.existsSync(f.path)) {
      try {
        fs.unlinkSync(f.path);
      } catch {
        // Ignore cleanup lock
      }
    }
  }
}

complaintRouter.post(
  '/',
  diskUpload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'audio', maxCount: 1 },
  ]),
  handleUploadErrors,
  async (req: Request, res: Response) => {
    const user = req.user!;
    const files = req.files as
      | Record<string, Express.Multer.File[]>
      | undefined;
    const imageFile = files?.image?.[0];
    const audioFile = files?.audio?.[0];

    let parsedAiAnalysis: unknown = null;
    if (
      typeof req.body.ai_analysis === 'string' &&
      req.body.ai_analysis.trim()
    ) {
      try {
        parsedAiAnalysis = JSON.parse(req.body.ai_analysis);
      } catch {
        cleanupUploadedFiles(imageFile, audioFile);
        res.status(400).json({ error: 'Invalid JSON in ai_analysis field.' });
        return;
      }
    }

    const parsed = CreateComplaintSchema.safeParse({
      title: req.body.title,
      description: req.body.description,
      category: req.body.category || undefined,
      priority: req.body.priority || undefined,
      department: req.body.department || undefined,
      location: req.body.location,
      latitude:
        req.body.latitude !== undefined && req.body.latitude !== ''
          ? req.body.latitude
          : null,
      longitude:
        req.body.longitude !== undefined && req.body.longitude !== ''
          ? req.body.longitude
          : null,
      ai_analysis: parsedAiAnalysis,
    });

    if (!parsed.success) {
      cleanupUploadedFiles(imageFile, audioFile);
      res.status(400).json({
        error: 'Validation failed for complaint submission.',
        issues: parsed.error.issues,
      });
      return;
    }

    const data = parsed.data;

    // Enforce civic relevance screening on uploaded images (prevents random/irrelevant photos like a cup)
    if (imageFile) {
      if (data.ai_analysis && data.ai_analysis.is_civic_relevant === false) {
        cleanupUploadedFiles(imageFile, audioFile);
        recordAuditLog({
          complaintId: null,
          actionType: 'COMPLAINT_AUTO_DECLINED',
          actorType: 'ai',
          summary: `Auto-declined irrelevant image submission from ${user.email}: ${data.ai_analysis.detected_subject || 'Irrelevant image'}.`,
        });
        res.status(422).json({
          error: `Complaint auto-declined: uploaded image is not a relevant civic issue. ${data.ai_analysis.relevance_reason || ''}`,
          code: 'IRRELEVANT_IMAGE',
          rejection: {
            is_civic_relevant: false,
            detected_subject: data.ai_analysis.detected_subject || 'Irrelevant image',
            relevance_reason:
              data.ai_analysis.relevance_reason ||
              'Image does not depict a civic or public infrastructure issue.',
            confidence: data.ai_analysis.confidence,
            model_used: data.ai_analysis.model_used,
          },
        });
        return;
      }

      if (!data.ai_analysis && isGeminiConfigured()) {
        try {
          const imgBuf = fs.readFileSync(imageFile.path);
          const screened = await analyzeImageEvidence({
            buffer: imgBuf,
            mimeType: imageFile.mimetype.split(';')[0].trim().toLowerCase(),
            description: data.description,
            location: data.location,
            categoryHint: data.category,
          });
          data.ai_analysis = screened;
        } catch (err) {
          if (err instanceof IrrelevantImageError) {
            cleanupUploadedFiles(imageFile, audioFile);
            recordAuditLog({
              complaintId: null,
              actionType: 'COMPLAINT_AUTO_DECLINED',
              actorType: 'ai',
              summary: `Auto-declined irrelevant image submission from ${user.email}: ${err.rejection.detected_subject}.`,
            });
            res.status(422).json({
              error: err.message,
              code: err.code,
              rejection: err.rejection,
            });
            return;
          }
          cleanupUploadedFiles(imageFile, audioFile);
          const statusCode =
            err instanceof GeminiServiceError ? err.statusCode : 502;
          const code =
            err instanceof GeminiServiceError
              ? err.code
              : 'IMAGE_VERIFICATION_FAILED';
          const message =
            err instanceof Error
              ? err.message
              : 'Image relevance verification failed. Please retry before submitting.';
          res.status(statusCode).json({ error: message, code });
          return;
        }
      }
    }
    const category: CivicCategory =
      data.category ?? data.ai_analysis?.category ?? 'Other';

    const routingRec = recommendDepartmentForComplaint({
      category,
      description: data.description,
    });

    const aiRecommendedDept =
      data.ai_analysis?.department ?? routingRec.recommended_department;
    // Citizens cannot officially assign departments; store provisional/recommended until admin confirms
    const department =
      user.role === 'ADMIN'
        ? (data.department ?? aiRecommendedDept)
        : aiRecommendedDept;

    const priorityAssessment = evaluateIntelligentPriority({
      title: data.title,
      description: data.description,
      category,
      location: data.location,
      relatedReportsCount: 0,
      aiAnalysis: (data.ai_analysis ?? null) as ReturnType<
        typeof mapComplaintRow
      >['ai_analysis'],
      persist: false,
    });

    const priority =
      user.role === 'ADMIN'
        ? (data.priority ??
          data.ai_analysis?.severity ??
          priorityAssessment.priority_level)
        : (data.ai_analysis?.severity ?? priorityAssessment.priority_level);

    const aiStatus = data.ai_analysis
      ? data.ai_analysis.requires_human_review
        ? 'pending_review'
        : 'analyzed'
      : 'not_analyzed';

    const db = getDb();
    const ticketId = generateNextTicketId();
    const now = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO complaints (
          user_id, ticket_id, title, description, category, priority, department, status,
          location, latitude, longitude, image_path, audio_path,
          ai_status, ai_analysis_json, ai_recommended_department, ai_decision_status,
          priority_explanation, priority_supporting_evidence_json, recommended_action,
          internal_notes, is_sample, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Submitted', ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, '', 0, ?, ?)`,
      )
      .run(
        user.id,
        ticketId,
        data.title,
        data.description,
        category,
        priority,
        department,
        data.location,
        data.latitude ?? null,
        data.longitude ?? null,
        imageFile ? imageFile.filename : null,
        audioFile ? audioFile.filename : null,
        aiStatus,
        data.ai_analysis ? JSON.stringify(data.ai_analysis) : null,
        aiRecommendedDept,
        priorityAssessment.explanation,
        JSON.stringify(priorityAssessment.supporting_evidence),
        priorityAssessment.recommended_next_action,
        now,
        now,
      );

    const complaintId = Number(result.lastInsertRowid);

    const evidenceStmt = db.prepare(
      `INSERT INTO complaint_evidence (
        complaint_id, evidence_type, file_path, mime_type, original_name, extracted_text, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    evidenceStmt.run(
      complaintId,
      'text',
      null,
      'text/plain',
      null,
      data.description,
      now,
    );
    if (imageFile) {
      evidenceStmt.run(
        complaintId,
        'image',
        imageFile.filename,
        imageFile.mimetype,
        imageFile.originalname,
        data.ai_analysis?.visual_evidence.join('; ') ?? null,
        now,
      );
    }
    if (audioFile) {
      evidenceStmt.run(
        complaintId,
        'audio',
        audioFile.filename,
        audioFile.mimetype,
        audioFile.originalname,
        data.ai_analysis?.audio_extraction?.transcript_or_summary ?? null,
        now,
      );
    }

    recordStatusHistory({
      complaintId,
      fromStatus: null,
      toStatus: 'Submitted',
      changedBy: `${user.full_name} (${user.role})`,
      note: 'Initial complaint submission recorded.',
    });

    recordAuditLog({
      complaintId,
      actionType: 'COMPLAINT_CREATED',
      actorType: user.role === 'ADMIN' ? 'admin' : 'citizen',
      summary: `${user.full_name} submitted ${ticketId} (${category}). AI recommended department "${aiRecommendedDept}" and priority ${priorityAssessment.priority_level}.`,
    });

    let duplicateScan = { matches: [] as unknown[], threshold: 0.75 };
    try {
      duplicateScan = await detectDuplicateCandidates({
        complaintId,
        title: data.title,
        description: data.description,
        category,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        includeSample: true,
        persistLinks: true,
      });
    } catch (err) {
      console.warn('[Complaints] Duplicate scan skipped on create:', err);
    }

    createComplaintAutomationNotifications({
      complaintId,
      ticketId,
      title: data.title,
      priority,
      recommendedDepartment: aiRecommendedDept,
      duplicateMatchesCount: duplicateScan.matches.length,
    });

    const created = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(complaintId) as RawComplaintRow;

    res.status(201).json({
      complaint: mapComplaintRow(created),
      duplicate_candidates:
        user.role === 'ADMIN' ? duplicateScan.matches : [],
    });
  },
);

complaintRouter.patch(
  '/:id/status',
  requireAdmin,
  (req: Request, res: Response) => {
    const db = getDb();
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(id) as RawComplaintRow | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const parsed = UpdateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid status payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const { status: nextStatus, reason, note, changed_by } = parsed.data;
    const effectiveReason = (reason || note || '').trim();

    if (nextStatus === 'Rejected' && effectiveReason.length < 3) {
      res.status(400).json({
        error:
          'An administrator reason (at least 3 characters) is required when marking a complaint as Rejected.',
      });
      return;
    }

    const now = new Date().toISOString();
    const resolvedAt =
      nextStatus === 'Resolved' ? (existing.resolved_at ?? now) : null;
    const rejectionReason =
      nextStatus === 'Rejected' ? effectiveReason : null;
    const actor = changed_by?.trim() || req.user!.full_name;

    db.prepare(
      `UPDATE complaints
       SET status = ?, resolved_at = ?, rejection_reason = ?, updated_at = ?
       WHERE id = ?`,
    ).run(nextStatus, resolvedAt, rejectionReason, now, id);

    recordStatusHistory({
      complaintId: id,
      fromStatus: existing.status,
      toStatus: nextStatus,
      changedBy: actor,
      note:
        effectiveReason ||
        `Status transitioned from ${existing.status} to ${nextStatus}.`,
    });

    recordAuditLog({
      complaintId: id,
      actionType: 'STATUS_WORKFLOW_CHANGE',
      actorType: 'admin',
      summary: `${actor} updated status: ${existing.status} -> ${nextStatus}${
        effectiveReason ? ` (${effectiveReason})` : ''
      }.`,
      details: {
        from_status: existing.status,
        to_status: nextStatus,
        changed_by: actor,
        reason: effectiveReason || null,
      },
    });

    const updated = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(id) as RawComplaintRow;

    res.json({
      complaint: mapComplaintRow(updated),
      status_history: listStatusHistory(id),
      audit_logs: listAuditLogs(id),
    });
  },
);

complaintRouter.patch('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const user = req.user!;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid complaint ID.' });
    return;
  }

  const existing = db
    .prepare('SELECT * FROM complaints WHERE id = ?')
    .get(id) as RawComplaintRow | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  if (user.role === 'CITIZEN') {
    if (existing.is_sample === 1 || existing.user_id !== user.id) {
      res.status(403).json({
        error: 'Access forbidden. You can only edit your own complaints.',
        code: 'FORBIDDEN_OWNERSHIP',
      });
      return;
    }

    const forbiddenAdminKeys = [
      'department',
      'status',
      'priority',
      'internal_notes',
      'category',
      'role',
      'user_id',
    ];
    for (const key of forbiddenAdminKeys) {
      if (req.body && req.body[key] !== undefined) {
        res.status(403).json({
          error: `Citizens are not authorized to modify administrative field "${key}".`,
          code: 'FORBIDDEN_FIELD',
        });
        return;
      }
    }

    if (
      existing.status !== 'Submitted' &&
      existing.status !== 'Under Review'
    ) {
      res.status(409).json({
        error: `Complaint details cannot be edited once status is "${existing.status}".`,
        code: 'EDIT_LOCKED',
      });
      return;
    }
  }

  const parsed = UpdateComplaintSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid update fields.',
      issues: parsed.error.issues,
    });
    return;
  }

  const u = parsed.data;
  const now = new Date().toISOString();

  if (user.role === 'CITIZEN') {
    db.prepare(
      `UPDATE complaints
       SET title = ?, description = ?, location = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      u.title ?? existing.title,
      u.description ?? existing.description,
      u.location ?? existing.location,
      now,
      id,
    );

    recordAuditLog({
      complaintId: id,
      actionType: 'CITIZEN_EDIT',
      actorType: 'citizen',
      summary: `Citizen ${user.full_name} updated complaint details.`,
    });

    const updated = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(id) as RawComplaintRow;
    res.json({
      complaint: { ...mapComplaintRow(updated), internal_notes: '' },
      status_history: listStatusHistory(id),
    });
    return;
  }

  const nextStatus = u.status ?? existing.status;
  const nextPriority = u.priority ?? existing.priority;
  const nextDepartment = u.department ?? existing.department;
  const nextDecisionStatus =
    u.department && u.department !== existing.ai_recommended_department
      ? 'overridden'
      : u.department && u.department === existing.ai_recommended_department
        ? 'confirmed'
        : existing.ai_decision_status;
  const resolvedAt =
    nextStatus === 'Resolved' ? (existing.resolved_at ?? now) : null;

  db.prepare(
    `UPDATE complaints
     SET title = ?, description = ?, location = ?, category = ?, priority = ?,
         department = ?, status = ?, resolved_at = ?, ai_decision_status = ?, internal_notes = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    u.title ?? existing.title,
    u.description ?? existing.description,
    u.location ?? existing.location,
    u.category ?? existing.category,
    nextPriority,
    nextDepartment,
    nextStatus,
    resolvedAt,
    nextDecisionStatus,
    u.internal_notes ?? existing.internal_notes,
    now,
    id,
  );

  if (nextStatus !== existing.status) {
    recordStatusHistory({
      complaintId: id,
      fromStatus: existing.status,
      toStatus: nextStatus,
      changedBy: user.full_name,
      note: u.internal_notes ? 'Status updated with notes.' : 'Status updated.',
    });
  }

  if (
    nextStatus !== existing.status ||
    nextPriority !== existing.priority ||
    nextDepartment !== existing.department
  ) {
    recordAuditLog({
      complaintId: id,
      actionType: 'ADMIN_TRIAGE_UPDATE',
      actorType: 'admin',
      summary: `${user.full_name} updated ticket: Status=${nextStatus}, Priority=${nextPriority}, Department=${nextDepartment}.`,
      details: {
        previous: {
          status: existing.status,
          priority: existing.priority,
          department: existing.department,
        },
        next: {
          status: nextStatus,
          priority: nextPriority,
          department: nextDepartment,
        },
      },
    });
  }

  const updated = db
    .prepare('SELECT * FROM complaints WHERE id = ?')
    .get(id) as RawComplaintRow;

  res.json({
    complaint: mapComplaintRow(updated),
    status_history: listStatusHistory(id),
    audit_logs: listAuditLogs(id),
  });
});

complaintRouter.post(
  '/:id/reanalyze',
  requireAdmin,
  async (req: Request, res: Response) => {
    const db = getDb();
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(id) as RawComplaintRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    try {
      let imageFile: { buffer: Buffer; mimeType: string } | null = null;
      let audioFile: { buffer: Buffer; mimeType: string } | null = null;

      if (row.image_path) {
        const fullPath = path.join(env.uploadDir, path.basename(row.image_path));
        if (fs.existsSync(fullPath)) {
          imageFile = {
            buffer: fs.readFileSync(fullPath),
            mimeType: inferMimeFromExtension(fullPath),
          };
        }
      }

      if (row.audio_path) {
        const fullPath = path.join(env.uploadDir, path.basename(row.audio_path));
        if (fs.existsSync(fullPath)) {
          audioFile = {
            buffer: fs.readFileSync(fullPath),
            mimeType: inferMimeFromExtension(fullPath),
          };
        }
      }

      const analysis = await analyzeFullComplaint({
        imageFile,
        audioFile,
        description: row.description,
        location: row.location,
        categoryHint: row.category as CivicCategory,
      });

      const routingRec = recommendDepartmentForComplaint({
        category: analysis.category,
        description: row.description,
      });

      const relatedCount = countRelatedLinks(id);
      const priorityEval = evaluateIntelligentPriority({
        complaintId: id,
        title: row.title,
        description: row.description,
        category: analysis.category,
        location: row.location,
        relatedReportsCount: relatedCount,
        aiAnalysis: analysis,
        persist: false,
      });

      const aiStatus = analysis.requires_human_review
        ? 'pending_review'
        : 'analyzed';
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE complaints
         SET ai_status = ?, ai_analysis_json = ?,
             ai_recommended_department = ?,
             priority_explanation = ?,
             priority_supporting_evidence_json = ?,
             recommended_action = ?,
             updated_at = ?
         WHERE id = ?`,
      ).run(
        aiStatus,
        JSON.stringify(analysis),
        analysis.department ?? routingRec.recommended_department,
        priorityEval.explanation,
        JSON.stringify(priorityEval.supporting_evidence),
        priorityEval.recommended_next_action,
        now,
        id,
      );

      recordAuditLog({
        complaintId: id,
        actionType: 'GEMINI_REANALYSIS',
        actorType: 'ai',
        summary: `Re-ran Gemini triage (${analysis.model_used}): suggested ${analysis.category}, provisional ${priorityEval.priority_level}.`,
      });

      const updated = db
        .prepare('SELECT * FROM complaints WHERE id = ?')
        .get(id) as RawComplaintRow;

      res.json({
        complaint: mapComplaintRow(updated),
        audit_logs: listAuditLogs(id),
      });
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      const msg = err instanceof Error ? err.message : 'Re-analysis failed';
      res.status(500).json({ error: msg });
    }
  },
);

complaintRouter.delete(
  '/:id',
  requireAdmin,
  (req: Request, res: Response) => {
    const db = getDb();
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }

    const row = db
      .prepare('SELECT ticket_id, title, image_path, audio_path FROM complaints WHERE id = ?')
      .get(id) as
      | {
          ticket_id: string;
          title: string;
          image_path: string | null;
          audio_path: string | null;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const rawReason =
      req.body && typeof req.body === 'object' && 'reason' in req.body
        ? String((req.body as { reason?: unknown }).reason ?? '').trim()
        : '';
    if (
      req.body &&
      typeof req.body === 'object' &&
      'reason' in req.body &&
      rawReason.length < 3
    ) {
      res.status(400).json({
        error:
          'Deletion reason must be at least 3 characters when provided.',
      });
      return;
    }

    for (const fileRef of [row.image_path, row.audio_path]) {
      if (fileRef) {
        const full = path.join(env.uploadDir, path.basename(fileRef));
        if (fs.existsSync(full)) {
          fs.unlinkSync(full);
        }
      }
    }

    recordAuditLog({
      complaintId: null,
      actionType: 'COMPLAINT_DELETED',
      actorType: 'admin',
      summary: `${req.user!.full_name} permanently deleted ${row.ticket_id} ("${row.title}")${
        rawReason ? `: ${rawReason}` : ''
      }.`,
      details: {
        deleted_complaint_id: id,
        ticket_id: row.ticket_id,
        title: row.title,
        deleted_by: req.user!.full_name,
        reason: rawReason || null,
      },
    });

    db.prepare('DELETE FROM complaints WHERE id = ?').run(id);
    res.json({ deleted: true, ticket_id: row.ticket_id, reason: rawReason || null });
  },
);
