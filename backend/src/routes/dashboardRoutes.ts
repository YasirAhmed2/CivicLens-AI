import { Router, type Request, type Response } from 'express';
import { getDb, mapComplaintRow, type RawComplaintRow } from '../db/database.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import {
  CIVIC_CATEGORIES,
  COMPLAINT_STATUSES,
  DEPARTMENTS,
  PENDING_STATUSES,
  SEVERITY_LEVELS,
  type ComplaintStatus,
} from '../types/civic.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, requireAdmin);

dashboardRouter.get('/analytics', (req: Request, res: Response) => {
  const db = getDb();
  const includeSample = req.query.includeSample === 'true';

  const allCounts = db
    .prepare(
      `SELECT
         SUM(CASE WHEN is_sample = 0 THEN 1 ELSE 0 END) as real_count,
         SUM(CASE WHEN is_sample = 1 THEN 1 ELSE 0 END) as sample_count
       FROM complaints`,
    )
    .get() as { real_count: number | null; sample_count: number | null };

  const where = includeSample ? '' : 'WHERE is_sample = 0';
  const rows = db
    .prepare(`SELECT * FROM complaints ${where} ORDER BY created_at DESC`)
    .all() as RawComplaintRow[];

  const complaints = rows.map(mapComplaintRow);

  const totalComplaints = complaints.length;
  const pendingComplaints = complaints.filter((c) =>
    (PENDING_STATUSES as readonly ComplaintStatus[]).includes(c.status),
  ).length;
  const highAndCriticalComplaints = complaints.filter(
    (c) => c.priority === 'High' || c.priority === 'Critical',
  ).length;
  const resolvedComplaints = complaints.filter(
    (c) => c.status === 'Resolved',
  ).length;
  const rejectedComplaints = complaints.filter(
    (c) => c.status === 'Rejected',
  ).length;

  // Calculate average resolution time ONLY when sufficient real resolved timestamp data exists (>= 2 resolved rows with resolved_at)
  const resolutionDurationsHours: number[] = [];
  for (const c of complaints) {
    if (c.status === 'Resolved' && c.resolved_at && c.created_at) {
      const start = Date.parse(c.created_at);
      const end = Date.parse(c.resolved_at);
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        resolutionDurationsHours.push((end - start) / (1000 * 60 * 60));
      }
    }
  }

  const averageResolutionHours =
    resolutionDurationsHours.length >= 2
      ? Number(
          (
            resolutionDurationsHours.reduce((sum, h) => sum + h, 0) /
            resolutionDurationsHours.length
          ).toFixed(1),
        )
      : null;

  const byCategory = CIVIC_CATEGORIES.map((category) => ({
    category,
    count: complaints.filter((c) => c.category === category).length,
  }));

  const byDepartment = DEPARTMENTS.map((department) => {
    const deptItems = complaints.filter((c) => c.department === department);
    return {
      department,
      total: deptItems.length,
      pending: deptItems.filter((c) =>
        (PENDING_STATUSES as readonly ComplaintStatus[]).includes(c.status),
      ).length,
      resolved: deptItems.filter((c) => c.status === 'Resolved').length,
      rejected: deptItems.filter((c) => c.status === 'Rejected').length,
    };
  });

  const byStatus = COMPLAINT_STATUSES.map((status) => ({
    status,
    count: complaints.filter((c) => c.status === status).length,
  }));

  const byPriority = SEVERITY_LEVELS.map((priority) => ({
    priority,
    count: complaints.filter((c) => c.priority === priority).length,
  }));

  res.json({
    include_sample: includeSample,
    dataset_counts: {
      real_count: allCounts.real_count ?? 0,
      sample_count: allCounts.sample_count ?? 0,
    },
    kpis: {
      total_complaints: totalComplaints,
      pending_complaints: pendingComplaints,
      high_and_critical_complaints: highAndCriticalComplaints,
      resolved_complaints: resolvedComplaints,
      rejected_complaints: rejectedComplaints,
      average_resolution_hours: averageResolutionHours,
      resolved_timestamp_samples: resolutionDurationsHours.length,
      resolution_time_note:
        averageResolutionHours !== null
          ? `Calculated from ${resolutionDurationsHours.length} resolved complaint timestamp(s).`
          : 'Insufficient resolved timestamp data (requires at least 2 resolved records with completion timestamps).',
    },
    by_category: byCategory,
    by_department: byDepartment,
    by_status: byStatus,
    by_priority: byPriority,
    recent_complaints: complaints.slice(0, 6),
  });
});

dashboardRouter.get('/map', (req: Request, res: Response) => {
  const db = getDb();
  const includeSample = req.query.includeSample === 'true';
  const where = includeSample ? '' : 'WHERE is_sample = 0';

  const rows = db
    .prepare(`SELECT * FROM complaints ${where} ORDER BY created_at DESC`)
    .all() as RawComplaintRow[];

  const complaints = rows.map(mapComplaintRow);

  const markers = complaints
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
      created_at: c.created_at,
    }));

  const unlocatedComplaints = complaints
    .filter((c) => c.latitude === null || c.longitude === null)
    .map((c) => ({
      id: c.id,
      ticket_id: c.ticket_id,
      title: c.title,
      category: c.category,
      priority: c.priority,
      status: c.status,
      location: c.location,
      location_label: 'Location unavailable' as const,
      is_sample: c.is_sample,
      created_at: c.created_at,
    }));

  res.json({
    include_sample: includeSample,
    markers,
    unlocated_complaints: unlocatedComplaints,
  });
});
