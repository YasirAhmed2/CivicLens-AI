import { z } from 'zod';
import {
  getDb,
  listDepartmentRules,
  mapComplaintRow,
  type RawComplaintRow,
} from '../db/database.js';
import {
  CIVIC_CATEGORIES,
  COMPLAINT_STATUSES,
  DEPARTMENTS,
  PENDING_STATUSES,
  SEVERITY_LEVELS,
  type ComplaintStatus,
} from '../types/civic.js';

const StatsFiltersSchema = z.object({
  category: z.enum(CIVIC_CATEGORIES).optional(),
  status: z.enum(COMPLAINT_STATUSES).optional(),
  priority: z.enum(SEVERITY_LEVELS).optional(),
  department: z.string().trim().max(120).optional(),
  includeSample: z.boolean().optional(),
});

const HighPriorityArgsSchema = z.object({
  includeSample: z.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(30).optional(),
});

const DepartmentWorkloadArgsSchema = z.object({
  includeSample: z.boolean().optional(),
});

const RecurringIssuesArgsSchema = z.object({
  location: z.string().trim().max(120).optional(),
  category: z.enum(CIVIC_CATEGORIES).optional(),
  includeSample: z.boolean().optional(),
});

const UnresolvedArgsSchema = z.object({
  department: z.string().trim().max(120).optional(),
  priority: z.enum(SEVERITY_LEVELS).optional(),
  limit: z.coerce.number().int().min(1).max(30).optional(),
  includeSample: z.boolean().optional(),
});

const DailyBriefingArgsSchema = z.object({
  includeSample: z.boolean().optional(),
});

function buildBaseWhere(
  includeSample: boolean,
  extraConditions: string[] = [],
  params: unknown[] = [],
) {
  const conditions = [...extraConditions];
  if (!includeSample) {
    conditions.push('is_sample = 0');
  }
  const whereSql =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereSql, params };
}

export function getComplaintStatistics(
  rawArgs: unknown,
  defaultIncludeSample: boolean,
): Record<string, unknown> {
  const parsed = StatsFiltersSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { error: 'Invalid filter arguments', issues: parsed.error.issues };
  }

  const f = parsed.data;
  const includeSample = f.includeSample ?? defaultIncludeSample;
  const conds: string[] = [];
  const params: unknown[] = [];

  if (f.category) {
    conds.push('category = ?');
    params.push(f.category);
  }
  if (f.status) {
    conds.push('status = ?');
    params.push(f.status);
  }
  if (f.priority) {
    conds.push('priority = ?');
    params.push(f.priority);
  }
  if (f.department) {
    conds.push('department = ?');
    params.push(f.department);
  }

  const { whereSql } = buildBaseWhere(includeSample, conds, params);
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM complaints ${whereSql} ORDER BY created_at DESC`)
    .all(...params) as RawComplaintRow[];

  const items = rows.map(mapComplaintRow);
  const realCount = items.filter((i) => !i.is_sample).length;
  const sampleCount = items.filter((i) => i.is_sample).length;
  const missingCoordinatesCount = items.filter(
    (i) => i.latitude === null || i.longitude === null,
  ).length;

  const byCategory: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  const byPriority: Record<string, number> = {};
  const byDepartment: Record<string, number> = {};

  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
    byPriority[item.priority] = (byPriority[item.priority] ?? 0) + 1;
    byDepartment[item.department] = (byDepartment[item.department] ?? 0) + 1;
  }

  return {
    scope: includeSample ? 'real_and_sample' : 'real_citizen_records_only',
    total_matching: items.length,
    data_origin_breakdown: {
      real_citizen_submissions: realCount,
      sample_demonstration_records: sampleCount,
    },
    pending_count: items.filter((i) =>
      (PENDING_STATUSES as readonly ComplaintStatus[]).includes(i.status),
    ).length,
    resolved_count: items.filter((i) => i.status === 'Resolved').length,
    rejected_count: items.filter((i) => i.status === 'Rejected').length,
    missing_gps_coordinates_count: missingCoordinatesCount,
    by_category: byCategory,
    by_status: byStatus,
    by_priority: byPriority,
    by_department: byDepartment,
  };
}

export function getHighPriorityComplaints(
  rawArgs: unknown,
  defaultIncludeSample: boolean,
): Record<string, unknown> {
  const parsed = HighPriorityArgsSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { error: 'Invalid arguments', issues: parsed.error.issues };
  }

  const includeSample = parsed.data.includeSample ?? defaultIncludeSample;
  const limit = parsed.data.limit ?? 15;
  const { whereSql, params } = buildBaseWhere(includeSample, [
    "priority IN ('Critical', 'High')",
    "status NOT IN ('Resolved', 'Rejected')",
  ]);

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM complaints ${whereSql}
       ORDER BY CASE priority WHEN 'Critical' THEN 1 ELSE 2 END, created_at DESC
       LIMIT ?`,
    )
    .all(...params, limit) as RawComplaintRow[];

  const items = rows.map(mapComplaintRow);
  return {
    scope: includeSample ? 'real_and_sample' : 'real_citizen_records_only',
    count: items.length,
    complaints: items.map((c) => ({
      ticket_id: c.ticket_id,
      origin: c.is_sample ? 'SAMPLE_DATA' : 'REAL_CITIZEN_SUBMISSION',
      title: c.title,
      category: c.category,
      priority: c.priority,
      status: c.status,
      assigned_department: c.department,
      ai_recommended_department: c.ai_recommended_department,
      ai_decision_status: c.ai_decision_status,
      location: c.location,
      coordinates_available: c.latitude !== null && c.longitude !== null,
      created_at: c.created_at,
    })),
  };
}

export function getDepartmentWorkload(
  rawArgs: unknown,
  defaultIncludeSample: boolean,
): Record<string, unknown> {
  const parsed = DepartmentWorkloadArgsSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { error: 'Invalid arguments', issues: parsed.error.issues };
  }

  const includeSample = parsed.data.includeSample ?? defaultIncludeSample;
  const { whereSql, params } = buildBaseWhere(includeSample);
  const db = getDb();

  const rows = db
    .prepare(`SELECT * FROM complaints ${whereSql}`)
    .all(...params) as RawComplaintRow[];
  const items = rows.map(mapComplaintRow);
  const rules = listDepartmentRules();
  const slaByName = new Map(rules.map((r) => [r.name, r.sla_hours]));

  const deptNames = Array.from(
    new Set([...DEPARTMENTS, ...items.map((i) => i.department)]),
  );

  const workload = deptNames
    .map((dept) => {
      const deptItems = items.filter((i) => i.department === dept);
      const pending = deptItems.filter((i) =>
        (PENDING_STATUSES as readonly ComplaintStatus[]).includes(i.status),
      );
      return {
        department: dept,
        total_assigned: deptItems.length,
        pending_count: pending.length,
        critical_or_high_pending: pending.filter(
          (i) => i.priority === 'Critical' || i.priority === 'High',
        ).length,
        awaiting_admin_routing_approval: deptItems.filter(
          (i) => i.ai_decision_status === 'pending' && i.ai_recommended_department,
        ).length,
        resolved_count: deptItems.filter((i) => i.status === 'Resolved').length,
        sla_target_hours: slaByName.get(dept) ?? 48,
      };
    })
    .sort((a, b) => b.pending_count - a.pending_count);

  return {
    scope: includeSample ? 'real_and_sample' : 'real_citizen_records_only',
    departments: workload,
  };
}

export function getRecurringIssues(
  rawArgs: unknown,
  defaultIncludeSample: boolean,
): Record<string, unknown> {
  const parsed = RecurringIssuesArgsSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { error: 'Invalid arguments', issues: parsed.error.issues };
  }

  const includeSample = parsed.data.includeSample ?? defaultIncludeSample;
  const conds: string[] = [];
  const params: unknown[] = [];

  if (parsed.data.category) {
    conds.push('category = ?');
    params.push(parsed.data.category);
  }
  if (parsed.data.location) {
    conds.push('LOWER(location) LIKE ?');
    params.push(`%${parsed.data.location.toLowerCase()}%`);
  }

  const { whereSql } = buildBaseWhere(includeSample, conds, params);
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM complaints ${whereSql} ORDER BY created_at DESC`)
    .all(...params) as RawComplaintRow[];

  const items = rows.map(mapComplaintRow);

  // Group by normalized area/location or ~500m geo bucket
  const areaGroups = new Map<
    string,
    { label: string; tickets: ReturnType<typeof mapComplaintRow>[] }
  >();

  for (const item of items) {
    const key =
      item.latitude !== null && item.longitude !== null
        ? `geo:${(Math.round(item.latitude * 200) / 200).toFixed(3)},${(
            Math.round(item.longitude * 200) / 200
          ).toFixed(3)}`
        : `loc:${item.location.toLowerCase().trim().slice(0, 40)}`;
    const bucket = areaGroups.get(key);
    if (bucket) {
      bucket.tickets.push(item);
    } else {
      areaGroups.set(key, { label: item.location, tickets: [item] });
    }
  }

  const recurringAreas = Array.from(areaGroups.values())
    .filter((g) => g.tickets.length >= 2)
    .map((g) => ({
      area: g.label,
      report_count: g.tickets.length,
      categories: Array.from(new Set(g.tickets.map((t) => t.category))),
      tickets: g.tickets.map((t) => ({
        ticket_id: t.ticket_id,
        origin: t.is_sample ? 'SAMPLE_DATA' : 'REAL_CITIZEN_SUBMISSION',
        title: t.title,
        priority: t.priority,
        status: t.status,
      })),
    }))
    .sort((a, b) => b.report_count - a.report_count);

  const linkRows = db
    .prepare(
      `SELECT dl.similarity_score, dl.status,
              s.ticket_id as source_ticket, s.title as source_title, s.is_sample as source_sample,
              t.ticket_id as target_ticket, t.title as target_title, t.is_sample as target_sample
       FROM duplicate_links dl
       JOIN complaints s ON s.id = dl.source_complaint_id
       JOIN complaints t ON t.id = dl.target_complaint_id
       WHERE dl.status != 'dismissed'
       ${includeSample ? '' : 'AND s.is_sample = 0 AND t.is_sample = 0'}
       ORDER BY dl.similarity_score DESC
       LIMIT 15`,
    )
    .all();

  return {
    scope: includeSample ? 'real_and_sample' : 'real_citizen_records_only',
    matching_complaints_checked: items.length,
    recurring_area_clusters: recurringAreas,
    similarity_linked_pairs: linkRows,
  };
}

export function getUnresolvedComplaints(
  rawArgs: unknown,
  defaultIncludeSample: boolean,
): Record<string, unknown> {
  const parsed = UnresolvedArgsSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { error: 'Invalid arguments', issues: parsed.error.issues };
  }

  const includeSample = parsed.data.includeSample ?? defaultIncludeSample;
  const limit = parsed.data.limit ?? 20;
  const conds: string[] = ["status NOT IN ('Resolved', 'Rejected')"];
  const params: unknown[] = [];

  if (parsed.data.department) {
    conds.push('department = ?');
    params.push(parsed.data.department);
  }
  if (parsed.data.priority) {
    conds.push('priority = ?');
    params.push(parsed.data.priority);
  }

  const { whereSql } = buildBaseWhere(includeSample, conds, params);
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM complaints ${whereSql}
       ORDER BY CASE priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, created_at DESC
       LIMIT ?`,
    )
    .all(...params, limit) as RawComplaintRow[];

  const items = rows.map(mapComplaintRow);
  return {
    scope: includeSample ? 'real_and_sample' : 'real_citizen_records_only',
    unresolved_count_returned: items.length,
    complaints: items.map((c) => ({
      ticket_id: c.ticket_id,
      origin: c.is_sample ? 'SAMPLE_DATA' : 'REAL_CITIZEN_SUBMISSION',
      title: c.title,
      category: c.category,
      priority: c.priority,
      status: c.status,
      department: c.department,
      location: c.location,
      coordinates_available: c.latitude !== null && c.longitude !== null,
      created_at: c.created_at,
    })),
  };
}

export function generateDailyBriefingData(
  rawArgs: unknown,
  defaultIncludeSample: boolean,
): Record<string, unknown> {
  const parsed = DailyBriefingArgsSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return { error: 'Invalid arguments', issues: parsed.error.issues };
  }

  const includeSample = parsed.data.includeSample ?? defaultIncludeSample;
  const db = getDb();
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const stats = getComplaintStatistics({ includeSample }, includeSample);
  const highPriority = getHighPriorityComplaints(
    { includeSample, limit: 10 },
    includeSample,
  );
  const workload = getDepartmentWorkload({ includeSample }, includeSample);
  const recurring = getRecurringIssues({ includeSample }, includeSample);

  const recentWhere = includeSample
    ? 'WHERE created_at >= ?'
    : 'WHERE is_sample = 0 AND created_at >= ?';

  const last24hCountRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM complaints ${recentWhere}`)
    .get(since24h) as { cnt: number };

  const pendingNotificationsRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM admin_notifications WHERE acknowledged = 0`,
    )
    .get() as { cnt: number };

  const pendingDuplicatesRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM duplicate_links WHERE status = 'pending'`,
    )
    .get() as { cnt: number };

  return {
    briefing_generated_at: new Date().toISOString(),
    scope: includeSample ? 'real_and_sample' : 'real_citizen_records_only',
    last_24h_submissions: last24hCountRow?.cnt ?? 0,
    unacknowledged_admin_notifications: pendingNotificationsRow?.cnt ?? 0,
    pending_duplicate_reviews: pendingDuplicatesRow?.cnt ?? 0,
    statistics: stats,
    high_priority_queue: highPriority,
    department_workload: workload,
    recurring_issues: recurring,
  };
}

export function executeAuthorizedCopilotTool(
  name: string,
  args: unknown,
  defaultIncludeSample: boolean,
): Record<string, unknown> {
  switch (name) {
    case 'getComplaintStatistics':
      return getComplaintStatistics(args, defaultIncludeSample);
    case 'getHighPriorityComplaints':
      return getHighPriorityComplaints(args, defaultIncludeSample);
    case 'getDepartmentWorkload':
      return getDepartmentWorkload(args, defaultIncludeSample);
    case 'getRecurringIssues':
      return getRecurringIssues(args, defaultIncludeSample);
    case 'getUnresolvedComplaints':
      return getUnresolvedComplaints(args, defaultIncludeSample);
    case 'generateDailyBriefing':
      return generateDailyBriefingData(args, defaultIncludeSample);
    default:
      return { error: `Unauthorized or unknown tool "${name}".` };
  }
}
