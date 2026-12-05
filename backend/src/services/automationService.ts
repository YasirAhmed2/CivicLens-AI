import { getDb, recordAuditLog } from '../db/database.js';
import type { SeverityLevel } from '../types/civic.js';

export type NotificationType =
  | 'priority_review'
  | 'duplicate_warning'
  | 'department_recommendation';

export interface AdminNotificationRecord {
  id: number;
  complaint_id: number | null;
  ticket_id: string | null;
  notification_type: NotificationType;
  severity: 'critical' | 'high' | 'info';
  title: string;
  message: string;
  acknowledged: boolean;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export function createComplaintAutomationNotifications(params: {
  complaintId: number;
  ticketId: string;
  title: string;
  priority: SeverityLevel;
  recommendedDepartment: string;
  duplicateMatchesCount: number;
}): void {
  const db = getDb();
  const now = new Date().toISOString();

  const insertStmt = db.prepare(`
    INSERT INTO admin_notifications (
      complaint_id, notification_type, severity, title, message, acknowledged, created_at
    ) VALUES (?, ?, ?, ?, ?, 0, ?)
  `);

  // A. Department recommendation awaiting human approval
  insertStmt.run(
    params.complaintId,
    'department_recommendation',
    'info',
    `Department Recommendation: ${params.ticketId}`,
    `AI routing recommends "${params.recommendedDepartment}" for "${params.title}". Human approval is required before official dispatch.`,
    now,
  );

  // B. Priority notification when Critical or High requires review
  if (params.priority === 'Critical' || params.priority === 'High') {
    insertStmt.run(
      params.complaintId,
      'priority_review',
      params.priority === 'Critical' ? 'critical' : 'high',
      `${params.priority} Priority Review Required: ${params.ticketId}`,
      `Complaint "${params.title}" was provisionally assessed as ${params.priority} priority and requires immediate administrator verification.`,
      now,
    );
  }

  // C. Duplicate warning when potentially similar complaints are submitted
  if (params.duplicateMatchesCount > 0) {
    insertStmt.run(
      params.complaintId,
      'duplicate_warning',
      'high',
      `Potential Duplicate Warning: ${params.ticketId}`,
      `${params.duplicateMatchesCount} potentially similar complaint(s) detected. Review similarity scores before merging or linking.`,
      now,
    );
  }
}

export function listAdminNotifications(
  includeAcknowledged = false,
): AdminNotificationRecord[] {
  const db = getDb();
  const where = includeAcknowledged ? '' : 'WHERE n.acknowledged = 0';

  const rows = db
    .prepare(
      `SELECT
         n.id, n.complaint_id, c.ticket_id, n.notification_type,
         n.severity, n.title, n.message, n.acknowledged,
         n.acknowledged_by, n.acknowledged_at, n.created_at
       FROM admin_notifications n
       LEFT JOIN complaints c ON c.id = n.complaint_id
       ${where}
       ORDER BY n.acknowledged ASC, n.created_at DESC
       LIMIT 30`,
    )
    .all() as Array<{
    id: number;
    complaint_id: number | null;
    ticket_id: string | null;
    notification_type: NotificationType;
    severity: 'critical' | 'high' | 'info';
    title: string;
    message: string;
    acknowledged: number;
    acknowledged_by: string | null;
    acknowledged_at: string | null;
    created_at: string;
  }>;

  return rows.map((r) => ({
    ...r,
    acknowledged: r.acknowledged === 1,
  }));
}

export function acknowledgeAdminNotification(params: {
  id: number;
  acknowledgedBy?: string;
}): AdminNotificationRecord | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, complaint_id, title FROM admin_notifications WHERE id = ?')
    .get(params.id) as
    | { id: number; complaint_id: number | null; title: string }
    | undefined;

  if (!existing) return null;

  const actor = params.acknowledgedBy?.trim() || 'Municipal Administrator';
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE admin_notifications
     SET acknowledged = 1, acknowledged_by = ?, acknowledged_at = ?
     WHERE id = ?`,
  ).run(actor, now, params.id);

  recordAuditLog({
    complaintId: existing.complaint_id,
    actionType: 'NOTIFICATION_ACKNOWLEDGED',
    actorType: 'admin',
    summary: `${actor} acknowledged alert: "${existing.title}".`,
  });

  const rows = listAdminNotifications(true);
  return rows.find((r) => r.id === params.id) ?? null;
}
