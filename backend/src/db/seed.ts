import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { getDb, getSetting, setSetting } from './database.js';

interface SampleSeedItem {
  ticket_id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  department: string;
  status: string;
  location: string;
  latitude: number;
  longitude: number;
  hoursAgo: number;
  internal_notes: string;
}

const DEFAULT_DEPARTMENT_RULES: Array<{
  name: string;
  category_rule: string;
  description: string;
  sla_hours: number;
}> = [
  {
    name: 'Road Maintenance',
    category_rule: 'Road Infrastructure',
    description: 'Asphalt patching, potholes, road cave-ins, and carriageway hazards.',
    sla_hours: 24,
  },
  {
    name: 'Sanitation Department',
    category_rule: 'Waste Management',
    description: 'Solid waste collection, overflowing skips, and illegal dumping.',
    sla_hours: 24,
  },
  {
    name: 'Water Management',
    category_rule: 'Water Supply',
    description: 'Pressurized water pipe leaks, valve bursts, and supply disruption.',
    sla_hours: 12,
  },
  {
    name: 'Drainage Department',
    category_rule: 'Drainage',
    description: 'Stormwater culverts, blocked grates, and sewage backflows.',
    sla_hours: 18,
  },
  {
    name: 'Electrical Maintenance',
    category_rule: 'Street Lighting',
    description: 'Streetlight outages, feeder faults, and exposed lighting wiring.',
    sla_hours: 24,
  },
  {
    name: 'General Maintenance',
    category_rule: 'Public Infrastructure',
    description: 'Sidewalks, footbridges, guardrails, and public facility repairs.',
    sla_hours: 48,
  },
  {
    name: 'General Municipal Services',
    category_rule: 'Other',
    description: 'Cross-departmental civic complaints requiring manual triage.',
    sla_hours: 72,
  },
];

const SAMPLE_COMPLAINTS: SampleSeedItem[] = [
  {
    ticket_id: 'CL-SAMPLE-001',
    title: 'Deep arterial pothole near Metro Station Sector G-9',
    description:
      'Sample demonstration record: Large asphalt crater spanning the left commuter lane near the pedestrian crossing, causing sudden braking and two-wheeler skids.',
    category: 'Road Infrastructure',
    priority: 'Critical',
    department: 'Road Maintenance',
    status: 'In Progress',
    location: 'Jinnah Avenue & Sector G-9 Signal',
    latitude: 33.6938,
    longitude: 73.0335,
    hoursAgo: 5,
    internal_notes: 'Sample crew dispatch scheduled with cold-mix asphalt unit.',
  },
  {
    ticket_id: 'CL-SAMPLE-002',
    title: 'Overflowing municipal waste skip outside Civic Market',
    description:
      'Sample demonstration record: Commercial waste container has not been cleared for 48 hours, blocking sidewalk access and attracting stray animals.',
    category: 'Waste Management',
    priority: 'High',
    department: 'Sanitation Department',
    status: 'Submitted',
    location: 'Melody Market Service Lane, G-6',
    latitude: 33.7145,
    longitude: 73.0811,
    hoursAgo: 11,
    internal_notes: '',
  },
  {
    ticket_id: 'CL-SAMPLE-003',
    title: 'Main distribution water pipe leakage flooding intersection',
    description:
      'Sample demonstration record: Pressurized clean water leaking from underground valve chamber for 6 hours, eroding road shoulder.',
    category: 'Water Supply',
    priority: 'High',
    department: 'Water Management',
    status: 'Under Review',
    location: 'Street 14, Sector F-8/3',
    latitude: 33.7082,
    longitude: 73.0462,
    hoursAgo: 18,
    internal_notes: 'Sample inspection requested from zonal valve team.',
  },
  {
    ticket_id: 'CL-SAMPLE-004',
    title: 'Blocked stormwater culvert causing standing sewage',
    description:
      'Sample demonstration record: Plastic debris and silt obstructing culvert inlet ahead of forecasted rain; foul odor reported by nearby school.',
    category: 'Drainage',
    priority: 'Critical',
    department: 'Drainage Department',
    status: 'Submitted',
    location: 'College Road Underpass, Sector F-7',
    latitude: 33.7204,
    longitude: 73.0589,
    hoursAgo: 3,
    internal_notes: '',
  },
  {
    ticket_id: 'CL-SAMPLE-005',
    title: 'Four consecutive street lighting poles out along school zone',
    description:
      'Sample demonstration record: Feeder circuit failure leaving 250 meters of pedestrian walkway unlit after dusk.',
    category: 'Street Lighting',
    priority: 'High',
    department: 'Electrical Maintenance',
    status: 'Assigned',
    location: 'Margalla Road, Sector F-6/3',
    latitude: 33.7312,
    longitude: 73.0772,
    hoursAgo: 26,
    internal_notes: 'Sample feeder relay test underway.',
  },
  {
    ticket_id: 'CL-SAMPLE-006',
    title: 'Collapsed concrete sidewalk slab near hospital entrance',
    description:
      'Sample demonstration record: Uneven broken pavement slab obstructing wheelchair ramp and elderly pedestrian passage.',
    category: 'Public Infrastructure',
    priority: 'Medium',
    department: 'General Maintenance',
    status: 'Submitted',
    location: 'PIMS Gate 2, Sector G-8',
    latitude: 33.7019,
    longitude: 73.0528,
    hoursAgo: 34,
    internal_notes: '',
  },
  {
    ticket_id: 'CL-SAMPLE-007',
    title: 'Damaged pedestrian guardrail at expressway footbridge',
    description:
      'Sample demonstration record: Two steel handrail sections bent and detached along eastern staircase landing.',
    category: 'Public Infrastructure',
    priority: 'Medium',
    department: 'General Maintenance',
    status: 'Resolved',
    location: 'Zero Point Interchange Footbridge',
    latitude: 33.6931,
    longitude: 73.0652,
    hoursAgo: 72,
    internal_notes: 'Sample welding repair verified completed.',
  },
  {
    ticket_id: 'CL-SAMPLE-008',
    title: 'Clogged roadside storm drain grate collecting rainwater',
    description:
      'Sample demonstration record: Leaf litter and construction gravel sealing curb inlet grate on downward slope.',
    category: 'Drainage',
    priority: 'Low',
    department: 'Drainage Department',
    status: 'Resolved',
    location: 'Khayaban-e-Suhrawardy, Aabpara',
    latitude: 33.7077,
    longitude: 73.0894,
    hoursAgo: 96,
    internal_notes: 'Sample vacuum clearing completed.',
  },
  {
    ticket_id: 'CL-SAMPLE-009',
    title: 'Flickering LED streetlamp at residential cul-de-sac',
    description:
      'Sample demonstration record: Driver ballast intermittently cutting out every 20 seconds overnight.',
    category: 'Street Lighting',
    priority: 'Low',
    department: 'Electrical Maintenance',
    status: 'Resolved',
    location: 'Street 31, Sector I-8/2',
    latitude: 33.6684,
    longitude: 73.0748,
    hoursAgo: 120,
    internal_notes: 'Sample LED driver replaced.',
  },
  {
    ticket_id: 'CL-SAMPLE-010',
    title: 'Uncollected garden trimmings & illegal dumping on greenbelt',
    description:
      'Sample demonstration record: Mixed household bags and tree branches dumped beside public park boundary wall.',
    category: 'Other',
    priority: 'Medium',
    department: 'General Municipal Services',
    status: 'Under Review',
    location: 'F-9 Park Eastern Gate',
    latitude: 33.7005,
    longitude: 73.0281,
    hoursAgo: 42,
    internal_notes: 'Sample enforcement notice queued.',
  },
];

export function initializeDefaultSettings(): void {
  const defaults: Record<string, string> = {
    show_sample_data: 'true',
    municipality_name: 'Metro Civic Operations Center',
    sla_critical_hours: '6',
    sla_high_hours: '24',
    sla_medium_hours: '72',
    duplicate_similarity_threshold: String(env.duplicateSimilarityThreshold),
  };

  for (const [key, val] of Object.entries(defaults)) {
    const existing = getSetting(key, '');
    if (!existing) {
      setSetting(key, val);
    }
  }
}

export function initializeDepartmentRules(): void {
  const db = getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO departments (
      name, category_rule, description, sla_hours, active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 1, ?, ?)
  `);

  const tx = db.transaction(() => {
    for (const rule of DEFAULT_DEPARTMENT_RULES) {
      stmt.run(
        rule.name,
        rule.category_rule,
        rule.description,
        rule.sla_hours,
        now,
        now,
      );
    }
  });
  tx();
}

export function seedSampleDataIfEmpty(): number {
  const db = getDb();
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM complaints')
    .get() as { cnt: number };

  if (countRow.cnt > 0) {
    return 0;
  }

  return insertSampleComplaints();
}

export function insertSampleComplaints(): number {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO complaints (
      ticket_id, title, description, category, priority, department,
      status, location, latitude, longitude, image_path, audio_path,
      ai_status, ai_analysis_json, ai_recommended_department, ai_decision_status,
      internal_notes, is_sample, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 'not_analyzed', NULL, NULL, 'pending', ?, 1, ?, ?)
  `);

  const now = Date.now();
  let inserted = 0;

  const tx = db.transaction(() => {
    for (const item of SAMPLE_COMPLAINTS) {
      const createdAt = new Date(
        now - item.hoursAgo * 60 * 60 * 1000,
      ).toISOString();
      const res = stmt.run(
        item.ticket_id,
        item.title,
        item.description,
        item.category,
        item.priority,
        item.department,
        item.status,
        item.location,
        item.latitude,
        item.longitude,
        item.internal_notes,
        createdAt,
        createdAt,
      );
      if (res.changes > 0) inserted += 1;
    }
  });

  tx();
  return inserted;
}

export function clearSampleComplaints(): number {
  const db = getDb();
  const res = db.prepare('DELETE FROM complaints WHERE is_sample = 1').run();
  return res.changes;
}

export async function seedInitialAdminFromEnv(): Promise<void> {
  const email = env.adminEmail.trim().toLowerCase();
  const password = env.adminPassword;
  if (!email || !password) {
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, role FROM users WHERE email = ?')
    .get(email) as { id: number; role: string } | undefined;

  if (existing) {
    return;
  }

  if (password.length < 8) {
    console.warn(
      '[Auth] ADMIN_PASSWORD in environment is under 8 characters; skipping initial admin seed.',
    );
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (
      full_name, email, password_hash, role, account_status, created_at, updated_at
    ) VALUES (?, ?, ?, 'ADMIN', 'active', ?, ?)`,
  ).run(env.adminName || 'CivicLens Administrator', email, passwordHash, now, now);

  console.info(`[Auth] Seeded initial ADMIN account for ${email}.`);
}
