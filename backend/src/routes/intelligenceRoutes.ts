import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  getDb,
  listAuditLogs,
  listDepartmentRules,
  mapComplaintRow,
  recordAuditLog,
  type RawComplaintRow,
} from '../db/database.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { CivicCategorySchema } from '../schemas/aiSchemas.js';
import { buildRealRecordsIntelligenceSummary } from '../services/clusteringService.js';
import {
  detectDuplicateCandidates,
  getConfiguredSimilarityThreshold,
  resolveDuplicateLink,
} from '../services/duplicateService.js';
import {
  countRelatedLinks,
  evaluateIntelligentPriority,
} from '../services/priorityService.js';
import {
  applyDepartmentRoutingDecision,
  recommendDepartmentForComplaint,
} from '../services/routingService.js';
import type { CivicCategory, StructuredCivicAnalysis } from '../types/civic.js';

export const intelligenceRouter = Router();
intelligenceRouter.use(requireAuth, requireAdmin);

const DuplicatesRequestSchema = z.object({
  complaint_id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().min(2).max(4000).optional(),
  category: CivicCategorySchema.optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  threshold: z.number().min(0.4).max(0.99).optional(),
  includeSample: z.boolean().optional(),
});

const ResolveDuplicateSchema = z.object({
  status: z.enum(['confirmed_duplicate', 'linked_related', 'dismissed']),
  decision_note: z.string().trim().max(1000).optional(),
  decided_by: z.string().trim().max(120).optional(),
});

const PriorityRequestSchema = z.object({
  complaint_id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().min(2).max(4000).optional(),
  category: CivicCategorySchema.optional(),
  location: z.string().trim().max(300).optional(),
  related_reports_count: z.coerce.number().int().min(0).max(500).optional(),
  persist: z.boolean().optional(),
});

const RouteRequestSchema = z.object({
  complaint_id: z.coerce.number().int().positive().optional(),
  category: CivicCategorySchema.optional(),
  description: z.string().trim().max(4000).optional(),
  action: z.enum(['recommend', 'confirm', 'override']).default('recommend'),
  department: z.string().trim().min(2).max(120).optional(),
  note: z.string().trim().max(500).optional(),
});

const UpdateDepartmentRuleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  category_rule: CivicCategorySchema.nullable().optional(),
  description: z.string().trim().max(400).optional(),
  sla_hours: z.coerce.number().int().min(1).max(720).optional(),
  active: z.boolean().optional(),
});

intelligenceRouter.post('/duplicates', async (req: Request, res: Response) => {
  const parsed = DuplicatesRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid duplicate detection payload.',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  try {
    if (d.complaint_id) {
      const db = getDb();
      const row = db
        .prepare('SELECT * FROM complaints WHERE id = ?')
        .get(d.complaint_id) as RawComplaintRow | undefined;

      if (!row) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }

      const result = await detectDuplicateCandidates({
        complaintId: row.id,
        title: row.title,
        description: row.description,
        category: row.category,
        latitude: row.latitude,
        longitude: row.longitude,
        threshold: d.threshold,
        includeSample: d.includeSample ?? true,
        persistLinks: true,
      });

      res.json(result);
      return;
    }

    if (!d.title || !d.description) {
      res.status(400).json({
        error: 'Provide complaint_id or both title and description.',
      });
      return;
    }

    const result = await detectDuplicateCandidates({
      title: d.title,
      description: d.description,
      category: d.category,
      latitude: d.latitude ?? null,
      longitude: d.longitude ?? null,
      threshold: d.threshold,
      includeSample: d.includeSample ?? true,
      persistLinks: false,
    });

    res.json(result);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Duplicate detection failed.';
    res.status(500).json({ error: msg });
  }
});

intelligenceRouter.patch(
  '/duplicates/:linkId',
  (req: Request, res: Response) => {
    const linkId = Number(req.params.linkId);
    if (!Number.isInteger(linkId)) {
      res.status(400).json({ error: 'Invalid duplicate link ID.' });
      return;
    }

    const parsed = ResolveDuplicateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid duplicate resolution payload.',
        issues: parsed.error.issues,
      });
      return;
    }

    const updated = resolveDuplicateLink({
      linkId,
      status: parsed.data.status,
      decisionNote: parsed.data.decision_note,
      decidedBy: parsed.data.decided_by,
    });

    if (!updated) {
      res.status(404).json({ error: 'Duplicate link record not found.' });
      return;
    }

    res.json({ duplicate_link: updated });
  },
);

intelligenceRouter.post('/priority', (req: Request, res: Response) => {
  const parsed = PriorityRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid priority assessment payload.',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;

  if (d.complaint_id) {
    const db = getDb();
    const row = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(d.complaint_id) as RawComplaintRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const mapped = mapComplaintRow(row);
    const relatedCount = countRelatedLinks(row.id);
    const assessment = evaluateIntelligentPriority({
      complaintId: row.id,
      title: mapped.title,
      description: mapped.description,
      category: mapped.category,
      location: mapped.location,
      relatedReportsCount: relatedCount,
      aiAnalysis: mapped.ai_analysis as StructuredCivicAnalysis | null,
      persist: d.persist ?? true,
    });

    res.json({
      priority_assessment: assessment,
      audit_logs: listAuditLogs(row.id),
    });
    return;
  }

  if (!d.title || !d.description) {
    res.status(400).json({
      error: 'Provide complaint_id or both title and description.',
    });
    return;
  }

  const assessment = evaluateIntelligentPriority({
    title: d.title,
    description: d.description,
    category: (d.category ?? 'Other') as CivicCategory,
    location: d.location ?? '',
    relatedReportsCount: d.related_reports_count ?? 0,
    aiAnalysis: null,
    persist: false,
  });

  res.json({ priority_assessment: assessment });
});

intelligenceRouter.post('/route', (req: Request, res: Response) => {
  const parsed = RouteRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid routing payload.',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  const db = getDb();

  if (d.complaint_id) {
    const row = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(d.complaint_id) as RawComplaintRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const recommendation = recommendDepartmentForComplaint({
      category: (d.category ?? row.category) as CivicCategory,
      description: d.description ?? row.description,
    });

    if (d.action === 'recommend') {
      db.prepare(
        `UPDATE complaints
         SET ai_recommended_department = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        recommendation.recommended_department,
        new Date().toISOString(),
        row.id,
      );

      recordAuditLog({
        complaintId: row.id,
        actionType: 'DEPARTMENT_RECOMMENDED',
        actorType: 'ai',
        summary: `Routing engine recommended "${recommendation.recommended_department}".`,
        details: { rationale: recommendation.rationale },
      });

      const updated = db
        .prepare('SELECT * FROM complaints WHERE id = ?')
        .get(row.id) as RawComplaintRow;

      res.json({
        recommendation,
        complaint: mapComplaintRow(updated),
        audit_logs: listAuditLogs(row.id),
      });
      return;
    }

    const targetDept =
      d.action === 'confirm'
        ? (row.ai_recommended_department || recommendation.recommended_department)
        : (d.department ?? recommendation.recommended_department);

    applyDepartmentRoutingDecision({
      complaintId: row.id,
      department: targetDept,
      action: d.action,
      note: d.note,
    });

    const updated = db
      .prepare('SELECT * FROM complaints WHERE id = ?')
      .get(row.id) as RawComplaintRow;

    res.json({
      recommendation,
      complaint: mapComplaintRow(updated),
      audit_logs: listAuditLogs(row.id),
    });
    return;
  }

  if (!d.category) {
    res.status(400).json({
      error: 'Provide complaint_id or category to evaluate department routing.',
    });
    return;
  }

  const recommendation = recommendDepartmentForComplaint({
    category: d.category,
    description: d.description,
  });

  res.json({ recommendation });
});

intelligenceRouter.get('/summary', (_req: Request, res: Response) => {
  const summary = buildRealRecordsIntelligenceSummary();
  const departments = listDepartmentRules();
  const duplicateThreshold = getConfiguredSimilarityThreshold();

  res.json({
    ...summary,
    department_rules: departments,
    duplicate_similarity_threshold: duplicateThreshold,
  });
});

intelligenceRouter.get('/departments', (_req: Request, res: Response) => {
  res.json({ departments: listDepartmentRules() });
});

intelligenceRouter.patch(
  '/departments/:id',
  (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid department ID.' });
      return;
    }

    const parsed = UpdateDepartmentRuleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid department rule update.',
        issues: parsed.error.issues,
      });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM departments WHERE id = ?')
      .get(id) as
      | {
          id: number;
          name: string;
          category_rule: string | null;
          description: string;
          sla_hours: number;
          active: number;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Department rule not found.' });
      return;
    }

    const u = parsed.data;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE departments
       SET name = ?, category_rule = ?, description = ?, sla_hours = ?, active = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      u.name ?? existing.name,
      u.category_rule !== undefined ? u.category_rule : existing.category_rule,
      u.description ?? existing.description,
      u.sla_hours ?? existing.sla_hours,
      u.active !== undefined ? (u.active ? 1 : 0) : existing.active,
      now,
      id,
    );

    recordAuditLog({
      complaintId: null,
      actionType: 'DEPARTMENT_RULE_UPDATED',
      actorType: 'admin',
      summary: `Updated routing rule for department "${u.name ?? existing.name}".`,
    });

    res.json({ departments: listDepartmentRules() });
  },
);
