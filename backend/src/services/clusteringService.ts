import { getDb, type RawComplaintRow } from '../db/database.js';
import type { SeverityLevel } from '../types/civic.js';

export interface IntelligenceClusterSummary {
  real_records_only: true;
  real_records_count: number;
  most_reported_categories: Array<{
    category: string;
    count: number;
    open_count: number;
  }>;
  repeated_areas: Array<{
    area_label: string;
    complaint_count: number;
    open_count: number;
    categories: string[];
    ticket_ids: string[];
    latitude: number | null;
    longitude: number | null;
  }>;
  similar_issue_groups: Array<{
    group_id: string;
    category: string;
    area_hint: string;
    reason: string;
    tickets: Array<{
      id: number;
      ticket_id: string;
      title: string;
      priority: SeverityLevel;
      status: string;
      location: string;
    }>;
  }>;
  top_departments: Array<{
    department: string;
    total_count: number;
    open_count: number;
    critical_high_count: number;
  }>;
  duplicate_links_summary: {
    pending: number;
    confirmed_duplicate: number;
    linked_related: number;
    dismissed: number;
  };
}

function normalizeAreaKey(location: string): string {
  return location
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

/**
 * Generates real-record-only clustering and intelligence summary.
 * Never fabricates location data, duplicate records, or sample-inflated statistics.
 */
export function buildRealRecordsIntelligenceSummary(): IntelligenceClusterSummary {
  const db = getDb();

  const realRows = db
    .prepare(
      `SELECT * FROM complaints
       WHERE is_sample = 0
       ORDER BY created_at DESC`,
    )
    .all() as RawComplaintRow[];

  const categoryMap = new Map<
    string,
    { count: number; open_count: number }
  >();
  const deptMap = new Map<
    string,
    { total_count: number; open_count: number; critical_high_count: number }
  >();

  // Group by geographic ~500m grid cell if coordinates exist, otherwise normalized location text
  const areaBuckets = new Map<
    string,
    {
      label: string;
      rows: RawComplaintRow[];
    }
  >();

  for (const row of realRows) {
    const isOpen = row.status !== 'Resolved' && row.status !== 'Rejected';

    const catEntry = categoryMap.get(row.category) ?? {
      count: 0,
      open_count: 0,
    };
    catEntry.count += 1;
    if (isOpen) catEntry.open_count += 1;
    categoryMap.set(row.category, catEntry);

    const deptEntry = deptMap.get(row.department) ?? {
      total_count: 0,
      open_count: 0,
      critical_high_count: 0,
    };
    deptEntry.total_count += 1;
    if (isOpen) deptEntry.open_count += 1;
    if (row.priority === 'Critical' || row.priority === 'High') {
      deptEntry.critical_high_count += 1;
    }
    deptMap.set(row.department, deptEntry);

    const bucketKey =
      row.latitude !== null && row.longitude !== null
        ? `geo:${(Math.round(row.latitude * 200) / 200).toFixed(3)},${(
            Math.round(row.longitude * 200) / 200
          ).toFixed(3)}`
        : `loc:${normalizeAreaKey(row.location)}`;

    const existingBucket = areaBuckets.get(bucketKey);
    if (existingBucket) {
      existingBucket.rows.push(row);
    } else {
      areaBuckets.set(bucketKey, {
        label: row.location,
        rows: [row],
      });
    }
  }

  const most_reported_categories = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({ category, ...stats }))
    .sort((a, b) => b.count - a.count);

  const top_departments = Array.from(deptMap.entries())
    .map(([department, stats]) => ({ department, ...stats }))
    .sort((a, b) => b.total_count - a.total_count);

  const repeated_areas = Array.from(areaBuckets.values())
    .filter((b) => b.rows.length >= 2)
    .map((b) => {
      const withCoords = b.rows.filter(
        (r) => r.latitude !== null && r.longitude !== null,
      );
      const avgLat =
        withCoords.length > 0
          ? Number(
              (
                withCoords.reduce((s, r) => s + (r.latitude ?? 0), 0) /
                withCoords.length
              ).toFixed(5),
            )
          : null;
      const avgLng =
        withCoords.length > 0
          ? Number(
              (
                withCoords.reduce((s, r) => s + (r.longitude ?? 0), 0) /
                withCoords.length
              ).toFixed(5),
            )
          : null;

      return {
        area_label: b.label,
        complaint_count: b.rows.length,
        open_count: b.rows.filter(
          (r) => r.status !== 'Resolved' && r.status !== 'Rejected',
        ).length,
        categories: Array.from(new Set(b.rows.map((r) => r.category))),
        ticket_ids: b.rows.map((r) => r.ticket_id),
        latitude: avgLat,
        longitude: avgLng,
      };
    })
    .sort((a, b) => b.complaint_count - a.complaint_count);

  // Similar issue groups from confirmed/pending duplicate_links among real complaints
  // plus same-category repeated-area real clusters
  const linkRows = db
    .prepare(
      `SELECT dl.source_complaint_id, dl.target_complaint_id, dl.similarity_score, dl.status
       FROM duplicate_links dl
       JOIN complaints s ON s.id = dl.source_complaint_id
       JOIN complaints t ON t.id = dl.target_complaint_id
       WHERE s.is_sample = 0 AND t.is_sample = 0 AND dl.status != 'dismissed'`,
    )
    .all() as Array<{
    source_complaint_id: number;
    target_complaint_id: number;
    similarity_score: number;
    status: string;
  }>;

  const byId = new Map(realRows.map((r) => [r.id, r]));
  const adj = new Map<number, Set<number>>();
  for (const link of linkRows) {
    if (!adj.has(link.source_complaint_id)) {
      adj.set(link.source_complaint_id, new Set());
    }
    if (!adj.has(link.target_complaint_id)) {
      adj.set(link.target_complaint_id, new Set());
    }
    adj.get(link.source_complaint_id)!.add(link.target_complaint_id);
    adj.get(link.target_complaint_id)!.add(link.source_complaint_id);
  }

  const visited = new Set<number>();
  const similar_issue_groups: IntelligenceClusterSummary['similar_issue_groups'] = [];
  let groupCounter = 1;

  for (const startId of adj.keys()) {
    if (visited.has(startId)) continue;
    const queue = [startId];
    const component: RawComplaintRow[] = [];
    visited.add(startId);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const row = byId.get(curr);
      if (row) component.push(row);
      for (const nxt of adj.get(curr) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }

    if (component.length >= 2) {
      similar_issue_groups.push({
        group_id: `GRP-${groupCounter++}`,
        category: component[0].category,
        area_hint: component[0].location,
        reason: 'Matched via embedding similarity / administrator link',
        tickets: component.map((c) => ({
          id: c.id,
          ticket_id: c.ticket_id,
          title: c.title,
          priority: c.priority as SeverityLevel,
          status: c.status,
          location: c.location,
        })),
      });
    }
  }

  // Also detect same-category + same-area real clusters not already linked
  for (const bucket of areaBuckets.values()) {
    if (bucket.rows.length < 2) continue;
    const byCat = new Map<string, RawComplaintRow[]>();
    for (const r of bucket.rows) {
      const list = byCat.get(r.category) ?? [];
      list.push(r);
      byCat.set(r.category, list);
    }
    for (const [cat, list] of byCat.entries()) {
      if (list.length < 2) continue;
      const allAlreadyGrouped = list.every((r) => visited.has(r.id));
      if (allAlreadyGrouped) continue;
      similar_issue_groups.push({
        group_id: `GRP-${groupCounter++}`,
        category: cat,
        area_hint: bucket.label,
        reason: 'Recurring category reports in the same geographic area',
        tickets: list.map((c) => ({
          id: c.id,
          ticket_id: c.ticket_id,
          title: c.title,
          priority: c.priority as SeverityLevel,
          status: c.status,
          location: c.location,
        })),
      });
    }
  }

  const linkCounts = db
    .prepare(
      `SELECT dl.status, COUNT(*) as cnt
       FROM duplicate_links dl
       JOIN complaints s ON s.id = dl.source_complaint_id
       WHERE s.is_sample = 0
       GROUP BY dl.status`,
    )
    .all() as Array<{ status: string; cnt: number }>;

  const dupSummary = {
    pending: 0,
    confirmed_duplicate: 0,
    linked_related: 0,
    dismissed: 0,
  };
  for (const row of linkCounts) {
    if (row.status in dupSummary) {
      dupSummary[row.status as keyof typeof dupSummary] = row.cnt;
    }
  }

  return {
    real_records_only: true,
    real_records_count: realRows.length,
    most_reported_categories,
    repeated_areas,
    similar_issue_groups,
    top_departments,
    duplicate_links_summary: dupSummary,
  };
}
