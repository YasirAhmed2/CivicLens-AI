import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import type {
  AiDecisionStatus,
  AiStatus,
  AuditLogRecord,
  CivicCategory,
  ComplaintEvidenceRecord,
  ComplaintRecord,
  ComplaintStatus,
  Department,
  DepartmentRule,
  SeverityLevel,
  StatusHistoryRecord,
  StructuredCivicAnalysis,
} from '../types/civic.js';

let dbInstance: Database.Database | null = null;

function ensureColumn(
  db: Database.Database,
  table: string,
  column: string,
  definition: string,
): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
    name: string;
  }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(env.databasePath), { recursive: true });
  fs.mkdirSync(env.uploadDir, { recursive: true });

  const db = new Database(env.databasePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'CITIZEN' CHECK(role IN ('CITIZEN', 'ADMIN')),
      account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active', 'suspended')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      ticket_id TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      department TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Submitted',
      location TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      image_path TEXT,
      audio_path TEXT,
      ai_status TEXT NOT NULL DEFAULT 'not_analyzed',
      ai_analysis_json TEXT,
      ai_recommended_department TEXT,
      ai_decision_status TEXT NOT NULL DEFAULT 'pending',
      priority_explanation TEXT,
      priority_supporting_evidence_json TEXT,
      recommended_action TEXT,
      parent_complaint_id INTEGER REFERENCES complaints(id) ON DELETE SET NULL,
      is_duplicate INTEGER NOT NULL DEFAULT 0,
      internal_notes TEXT NOT NULL DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaint_evidence (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      evidence_type TEXT NOT NULL,
      file_path TEXT,
      mime_type TEXT,
      original_name TEXT,
      extracted_text TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaint_embeddings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER NOT NULL UNIQUE REFERENCES complaints(id) ON DELETE CASCADE,
      model TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      embedding_json TEXT NOT NULL,
      dimensions INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS duplicate_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      target_complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      similarity_score REAL NOT NULL,
      text_similarity REAL NOT NULL,
      geo_distance_km REAL,
      category_match INTEGER NOT NULL DEFAULT 0,
      embedding_method TEXT NOT NULL DEFAULT 'gemini_embedding',
      status TEXT NOT NULL DEFAULT 'pending',
      decided_by TEXT,
      decision_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(source_complaint_id, target_complaint_id)
    );

    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category_rule TEXT UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sla_hours INTEGER NOT NULL DEFAULT 48,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
      from_status TEXT,
      to_status TEXT NOT NULL,
      changed_by TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER REFERENCES complaints(id) ON DELETE CASCADE,
      action_type TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      details_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER REFERENCES complaints(id) ON DELETE CASCADE,
      notification_type TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      acknowledged INTEGER NOT NULL DEFAULT 0,
      acknowledged_by TEXT,
      acknowledged_at TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Non-destructive column migrations for existing DBs
  ensureColumn(db, 'complaints', 'ai_recommended_department', 'TEXT');
  ensureColumn(
    db,
    'complaints',
    'ai_decision_status',
    "TEXT NOT NULL DEFAULT 'pending'",
  );
  ensureColumn(db, 'complaints', 'priority_explanation', 'TEXT');
  ensureColumn(db, 'complaints', 'priority_supporting_evidence_json', 'TEXT');
  ensureColumn(db, 'complaints', 'recommended_action', 'TEXT');
  ensureColumn(
    db,
    'complaints',
    'parent_complaint_id',
    'INTEGER REFERENCES complaints(id) ON DELETE SET NULL',
  );
  ensureColumn(db, 'complaints', 'is_duplicate', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn(db, 'complaints', 'rejection_reason', 'TEXT');
  ensureColumn(db, 'complaints', 'resolved_at', 'TEXT');
  ensureColumn(
    db,
    'complaints',
    'user_id',
    'INTEGER REFERENCES users(id) ON DELETE SET NULL',
  );

  // Normalize any legacy status values cleanly
  db.exec(`
    UPDATE complaints SET status = 'Submitted' WHERE status = 'Open';
    UPDATE complaints SET status = 'Resolved' WHERE status = 'Closed';
  `);

  // Indexes for fast filtering, clustering, and duplicate queries
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON user_sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_user_id ON complaints(user_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints(category);
    CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
    CREATE INDEX IF NOT EXISTS idx_complaints_priority ON complaints(priority);
    CREATE INDEX IF NOT EXISTS idx_complaints_is_sample ON complaints(is_sample);
    CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON complaints(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_evidence_complaint ON complaint_evidence(complaint_id);
    CREATE INDEX IF NOT EXISTS idx_dup_source ON duplicate_links(source_complaint_id);
    CREATE INDEX IF NOT EXISTS idx_dup_target ON duplicate_links(target_complaint_id);
    CREATE INDEX IF NOT EXISTS idx_dup_status ON duplicate_links(status);
    CREATE INDEX IF NOT EXISTS idx_history_complaint ON status_history(complaint_id);
    CREATE INDEX IF NOT EXISTS idx_audit_complaint ON audit_logs(complaint_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notif_ack ON admin_notifications(acknowledged, created_at DESC);
  `);

  dbInstance = db;
  return db;
}

export interface RawComplaintRow {
  id: number;
  user_id: number | null;
  ticket_id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  department: string;
  status: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  image_path: string | null;
  audio_path: string | null;
  ai_status: string;
  ai_analysis_json: string | null;
  ai_recommended_department: string | null;
  ai_decision_status: string;
  priority_explanation: string | null;
  priority_supporting_evidence_json: string | null;
  recommended_action: string | null;
  parent_complaint_id: number | null;
  is_duplicate: number;
  rejection_reason: string | null;
  resolved_at: string | null;
  internal_notes: string;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

export function mapComplaintRow(row: RawComplaintRow): ComplaintRecord {
  let aiAnalysis: StructuredCivicAnalysis | null = null;
  if (row.ai_analysis_json) {
    try {
      aiAnalysis = JSON.parse(row.ai_analysis_json) as StructuredCivicAnalysis;
    } catch {
      aiAnalysis = null;
    }
  }

  let supportingEvidence: string[] = [];
  if (row.priority_supporting_evidence_json) {
    try {
      const parsed = JSON.parse(row.priority_supporting_evidence_json);
      if (Array.isArray(parsed)) {
        supportingEvidence = parsed.map(String);
      }
    } catch {
      supportingEvidence = [];
    }
  }

  return {
    id: row.id,
    user_id: row.user_id ?? null,
    ticket_id: row.ticket_id,
    title: row.title,
    description: row.description,
    category: row.category as CivicCategory,
    priority: row.priority as SeverityLevel,
    department: row.department as Department,
    status: row.status as ComplaintStatus,
    location: row.location,
    latitude: row.latitude,
    longitude: row.longitude,
    image_url: row.image_path ? `/uploads/${path.basename(row.image_path)}` : null,
    audio_url: row.audio_path ? `/uploads/${path.basename(row.audio_path)}` : null,
    ai_status: row.ai_status as AiStatus,
    ai_analysis: aiAnalysis,
    ai_recommended_department: row.ai_recommended_department,
    ai_decision_status: (row.ai_decision_status || 'pending') as AiDecisionStatus,
    priority_explanation: row.priority_explanation,
    priority_supporting_evidence: supportingEvidence,
    recommended_action: row.recommended_action,
    parent_complaint_id: row.parent_complaint_id,
    is_duplicate: row.is_duplicate === 1,
    rejection_reason: row.rejection_reason ?? null,
    resolved_at: row.resolved_at ?? null,
    internal_notes: row.internal_notes,
    is_sample: row.is_sample === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function getSetting(key: string, defaultValue: string): string {
  const db = getDb();
  const row = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : defaultValue;
}

export function setSetting(key: string, value: string): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, value, new Date().toISOString());
}

export function generateNextTicketId(): string {
  const db = getDb();
  const row = db
    .prepare('SELECT MAX(id) as maxId FROM complaints')
    .get() as { maxId: number | null };
  const nextNum = (row?.maxId ?? 0) + 1001;
  return `CL-${nextNum}`;
}

export function recordAuditLog(params: {
  complaintId?: number | null;
  actionType: string;
  actorType: 'ai' | 'admin' | 'citizen' | 'system';
  summary: string;
  details?: Record<string, unknown>;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (complaint_id, action_type, actor_type, summary, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    params.complaintId ?? null,
    params.actionType,
    params.actorType,
    params.summary,
    params.details ? JSON.stringify(params.details) : null,
    new Date().toISOString(),
  );
}

export function recordStatusHistory(params: {
  complaintId: number;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string;
  note?: string;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO status_history (complaint_id, from_status, to_status, changed_by, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    params.complaintId,
    params.fromStatus,
    params.toStatus,
    params.changedBy,
    params.note ?? '',
    new Date().toISOString(),
  );
}

export function listComplaintEvidence(
  complaintId: number,
): ComplaintEvidenceRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, complaint_id, evidence_type, file_path, mime_type, original_name, extracted_text, created_at
       FROM complaint_evidence WHERE complaint_id = ? ORDER BY created_at ASC`,
    )
    .all(complaintId) as Array<{
    id: number;
    complaint_id: number;
    evidence_type: 'image' | 'audio' | 'text';
    file_path: string | null;
    mime_type: string | null;
    original_name: string | null;
    extracted_text: string | null;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    complaint_id: r.complaint_id,
    evidence_type: r.evidence_type,
    file_url: r.file_path ? `/uploads/${path.basename(r.file_path)}` : null,
    mime_type: r.mime_type,
    original_name: r.original_name,
    extracted_text: r.extracted_text,
    created_at: r.created_at,
  }));
}

export function listStatusHistory(complaintId: number): StatusHistoryRecord[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, complaint_id, from_status, to_status, changed_by, note, created_at
       FROM status_history WHERE complaint_id = ? ORDER BY created_at DESC`,
    )
    .all(complaintId) as StatusHistoryRecord[];
}

export function listAuditLogs(complaintId: number): AuditLogRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, complaint_id, action_type, actor_type, summary, details_json, created_at
       FROM audit_logs WHERE complaint_id = ? ORDER BY created_at DESC LIMIT 40`,
    )
    .all(complaintId) as Array<{
    id: number;
    complaint_id: number | null;
    action_type: string;
    actor_type: 'ai' | 'admin' | 'citizen' | 'system';
    summary: string;
    details_json: string | null;
    created_at: string;
  }>;

  return rows.map((r) => {
    let details: Record<string, unknown> | null = null;
    if (r.details_json) {
      try {
        details = JSON.parse(r.details_json) as Record<string, unknown>;
      } catch {
        details = null;
      }
    }
    return {
      id: r.id,
      complaint_id: r.complaint_id,
      action_type: r.action_type,
      actor_type: r.actor_type,
      summary: r.summary,
      details,
      created_at: r.created_at,
    };
  });
}

export function listDepartmentRules(): DepartmentRule[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, category_rule, description, sla_hours, active, created_at, updated_at
       FROM departments ORDER BY id ASC`,
    )
    .all() as Array<{
    id: number;
    name: string;
    category_rule: string | null;
    description: string;
    sla_hours: number;
    active: number;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category_rule: r.category_rule as CivicCategory | null,
    description: r.description,
    sla_hours: r.sla_hours,
    active: r.active === 1,
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));
}

export function buildDatabaseContextSummary(includeSample: boolean): string {
  const db = getDb();
  const whereClause = includeSample ? '' : 'WHERE is_sample = 0';
  const rows = db
    .prepare(
      `SELECT ticket_id, title, category, priority, department, status, location, is_sample, created_at, description
       FROM complaints ${whereClause}
       ORDER BY created_at DESC LIMIT 40`,
    )
    .all() as Array<{
    ticket_id: string;
    title: string;
    category: string;
    priority: string;
    department: string;
    status: string;
    location: string;
    is_sample: number;
    created_at: string;
    description: string;
  }>;

  if (rows.length === 0) {
    return 'No complaints currently match the active dataset filter.';
  }

  return rows
    .map((r) => {
      const origin =
        r.is_sample === 1 ? '[SAMPLE DATA]' : '[REAL CITIZEN SUBMISSION]';
      return `- ${r.ticket_id} ${origin} | ${r.title} | Category: ${r.category} | Priority: ${r.priority} | Dept: ${r.department} | Status: ${r.status} | Location: ${r.location} | Date: ${r.created_at.slice(0, 10)} | Note: ${r.description.slice(0, 140)}`;
    })
    .join('\n');
}
