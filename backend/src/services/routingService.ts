import {
  getDb,
  listDepartmentRules,
  recordAuditLog,
} from '../db/database.js';
import {
  CATEGORY_DEFAULT_DEPARTMENT,
  type CivicCategory,
  type DepartmentRule,
} from '../types/civic.js';

export interface RoutingRecommendation {
  recommended_department: string;
  rule_matched: DepartmentRule | null;
  rationale: string;
  sla_hours: number;
}

export function recommendDepartmentForComplaint(params: {
  category: CivicCategory;
  description?: string;
}): RoutingRecommendation {
  const rules = listDepartmentRules().filter((r) => r.active);
  const matched = rules.find((r) => r.category_rule === params.category) ?? null;

  if (matched) {
    return {
      recommended_department: matched.name,
      rule_matched: matched,
      rationale: `Matched configurable routing rule: "${params.category}" -> "${matched.name}" (SLA ${matched.sla_hours}h).`,
      sla_hours: matched.sla_hours,
    };
  }

  const fallback = CATEGORY_DEFAULT_DEPARTMENT[params.category];
  return {
    recommended_department: fallback,
    rule_matched: null,
    rationale: `Applied default category routing mapping: "${params.category}" -> "${fallback}".`,
    sla_hours: 48,
  };
}

export function applyDepartmentRoutingDecision(params: {
  complaintId: number;
  department: string;
  action: 'confirm' | 'override';
  actor?: string;
  note?: string;
}): {
  department: string;
  ai_decision_status: 'confirmed' | 'overridden';
} {
  const db = getDb();
  const now = new Date().toISOString();
  const decisionStatus =
    params.action === 'confirm' ? 'confirmed' : 'overridden';

  db.prepare(
    `UPDATE complaints
     SET department = ?, ai_decision_status = ?, updated_at = ?
     WHERE id = ?`,
  ).run(params.department, decisionStatus, now, params.complaintId);

  recordAuditLog({
    complaintId: params.complaintId,
    actionType:
      params.action === 'confirm'
        ? 'DEPARTMENT_CONFIRMED'
        : 'DEPARTMENT_OVERRIDDEN',
    actorType: 'admin',
    summary:
      params.action === 'confirm'
        ? `Administrator confirmed AI-recommended department "${params.department}".`
        : `Administrator overrode department routing to "${params.department}".`,
    details: {
      department: params.department,
      actor: params.actor ?? 'Municipal Administrator',
      note: params.note ?? '',
    },
  });

  return {
    department: params.department,
    ai_decision_status: decisionStatus,
  };
}
