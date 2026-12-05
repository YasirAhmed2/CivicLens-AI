import { getDb, recordAuditLog, type RawComplaintRow } from '../db/database.js';
import type {
  CivicCategory,
  IntelligentPriorityResult,
  SeverityLevel,
  StructuredCivicAnalysis,
} from '../types/civic.js';

const PHYSICAL_DANGER_RE =
  /\b(live wire|exposed wire|electrocution|collapse|sinkhole|gas leak|fire|deep crater|deep pothole|open manhole|flooding|sewage overflow|traffic hazard|accident)\b/i;
const ACCESSIBILITY_RE =
  /\b(school|hospital|clinic|wheelchair|pedestrian|sidewalk|footpath|ramps|elderly|blind|blocked entrance|impassable)\b/i;
const INFRASTRUCTURE_RE =
  /\b(main pipe|feeder|transformer|culvert|bridge|guardrail|arterial|highway|structural|substation|valve chamber)\b/i;
const URGENCY_RE =
  /\b(urgent|emergency|immediately|dangerous|days|hours|children|injured|injury|school|night|dark|unlit)\b/i;

export interface PriorityEvaluationInput {
  complaintId?: number;
  title: string;
  description: string;
  category: CivicCategory;
  location: string;
  relatedReportsCount?: number;
  aiAnalysis?: StructuredCivicAnalysis | null;
  persist?: boolean;
}

export function evaluateIntelligentPriority(
  input: PriorityEvaluationInput,
): IntelligentPriorityResult {
  const combinedText = `${input.title} ${input.description} ${input.location}`;
  const supportingEvidence: string[] = [];

  // 1. Potential physical danger (0..30)
  let physicalDanger = 8;
  if (input.aiAnalysis?.risk_assessment.public_danger_level === 'Severe') {
    physicalDanger = 28;
    supportingEvidence.push('AI visual/multimodal analysis flagged Severe public danger.');
  } else if (
    input.aiAnalysis?.risk_assessment.public_danger_level === 'Elevated'
  ) {
    physicalDanger = 21;
    supportingEvidence.push('AI risk assessment noted Elevated public danger.');
  } else if (PHYSICAL_DANGER_RE.test(combinedText)) {
    physicalDanger = 24;
    supportingEvidence.push('Physical hazard keywords detected in citizen report.');
  } else if (
    input.category === 'Drainage' ||
    input.category === 'Street Lighting' ||
    input.category === 'Road Infrastructure'
  ) {
    physicalDanger = 14;
  }

  // 2. Related citizen reports (0..10) — explicitly capped so report volume alone NEVER proves danger
  const relatedCount = Math.max(0, input.relatedReportsCount ?? 0);
  const relatedReportsPoints = Math.min(relatedCount * 3, 10);
  if (relatedCount > 0) {
    supportingEvidence.push(
      `${relatedCount} related/similar complaint(s) found (volume contributes up to 10 pts; cannot independently trigger Critical).`,
    );
  }

  // 3. Accessibility impact (0..15)
  let accessibilityImpact = 4;
  if (
    ACCESSIBILITY_RE.test(combinedText) ||
    (input.aiAnalysis?.risk_assessment.accessibility_impact &&
      ACCESSIBILITY_RE.test(input.aiAnalysis.risk_assessment.accessibility_impact))
  ) {
    accessibilityImpact = 14;
    supportingEvidence.push(
      'Accessibility impact identified for pedestrians, schools, hospitals, or mobility routes.',
    );
  }

  // 4. Infrastructure damage (0..20)
  let infrastructureDamage = 7;
  if (INFRASTRUCTURE_RE.test(combinedText)) {
    infrastructureDamage = 18;
    supportingEvidence.push('Core municipal infrastructure asset potentially damaged.');
  } else if (input.aiAnalysis && input.aiAnalysis.visual_evidence.length >= 2) {
    infrastructureDamage = 14;
    supportingEvidence.push(
      `Multiple visual damage indicators (${input.aiAnalysis.visual_evidence.length}) documented.`,
    );
  }

  // 5. Urgency reported by citizens (0..15)
  let citizenUrgency = 5;
  if (URGENCY_RE.test(combinedText)) {
    citizenUrgency = 13;
    supportingEvidence.push('Citizen text indicates time-sensitive or public-safety urgency.');
  }

  // 6. Confidence of visual evidence (0..10)
  let visualConfidence = 4;
  let guardrailApplied = false;
  let guardrailNote: string | null = null;

  if (input.aiAnalysis) {
    const conf = input.aiAnalysis.confidence;
    visualConfidence = Math.round(conf * 10);
    supportingEvidence.push(
      `Visual/multimodal evidence confidence: ${Math.round(conf * 100)}%.`,
    );
    if (conf < 0.6) {
      guardrailApplied = true;
      guardrailNote =
        'Evidence confidence is below 60%; human verification is required before critical escalation.';
    }
  } else {
    supportingEvidence.push(
      'No multimodal AI visual confidence attached; scored conservatively from verified report metadata.',
    );
  }

  const totalScore = Math.max(
    0,
    Math.min(
      100,
      physicalDanger +
        relatedReportsPoints +
        accessibilityImpact +
        infrastructureDamage +
        citizenUrgency +
        visualConfidence,
    ),
  );

  let priorityLevel: SeverityLevel;
  if (totalScore >= 76) {
    priorityLevel = 'Critical';
  } else if (totalScore >= 55) {
    priorityLevel = 'High';
  } else if (totalScore >= 34) {
    priorityLevel = 'Medium';
  } else {
    priorityLevel = 'Low';
  }

  // Hard guardrail: Never let duplicate report volume alone create Critical priority
  if (priorityLevel === 'Critical' && physicalDanger < 22) {
    priorityLevel = 'High';
    guardrailApplied = true;
    guardrailNote =
      'Critical priority withheld: physical danger indicators did not meet critical threshold (duplicate volume alone cannot escalate to Critical).';
  }

  const explanation = [
    `Provisional priority ${priorityLevel} (score ${totalScore}/100).`,
    `Physical danger (${physicalDanger}/30), infrastructure damage (${infrastructureDamage}/20), citizen urgency (${citizenUrgency}/15), accessibility (${accessibilityImpact}/15), visual confidence (${visualConfidence}/10), related reports (${relatedReportsPoints}/10).`,
    guardrailNote ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const recommendedNextAction =
    input.aiAnalysis?.recommended_action ||
    defaultActionForPriority(priorityLevel, input.category);

  const result: IntelligentPriorityResult = {
    priority_level: priorityLevel,
    score: totalScore,
    explanation,
    supporting_evidence: supportingEvidence,
    recommended_next_action: recommendedNextAction,
    factors: {
      physical_danger: physicalDanger,
      related_reports_count: relatedCount,
      related_reports_points: relatedReportsPoints,
      accessibility_impact: accessibilityImpact,
      infrastructure_damage: infrastructureDamage,
      citizen_urgency: citizenUrgency,
      visual_confidence: visualConfidence,
    },
    guardrail_applied: guardrailApplied,
    guardrail_note: guardrailNote,
  };

  if (input.complaintId && input.persist !== false) {
    const db = getDb();
    db.prepare(
      `UPDATE complaints
       SET priority_explanation = ?,
           priority_supporting_evidence_json = ?,
           recommended_action = ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(
      result.explanation,
      JSON.stringify(result.supporting_evidence),
      result.recommended_next_action,
      new Date().toISOString(),
      input.complaintId,
    );

    recordAuditLog({
      complaintId: input.complaintId,
      actionType: 'PRIORITY_ASSESSMENT',
      actorType: 'ai',
      summary: `AI priority engine recommended ${result.priority_level} (${result.score}/100).`,
      details: {
        priority_level: result.priority_level,
        score: result.score,
        guardrail_applied: result.guardrail_applied,
      },
    });
  }

  return result;
}

function defaultActionForPriority(
  priority: SeverityLevel,
  category: CivicCategory,
): string {
  if (priority === 'Critical') {
    return `Dispatch rapid-response inspection crew immediately for ${category} hazard containment and safety perimeter setup.`;
  }
  if (priority === 'High') {
    return `Schedule priority field inspection within 24 hours and prepare ${category} repair crew.`;
  }
  if (priority === 'Medium') {
    return `Assign to ${category} departmental work queue and confirm site conditions during routine patrol.`;
  }
  return `Log for scheduled preventive maintenance under ${category} operations.`;
}

export function countRelatedLinks(complaintId: number): number {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT COUNT(*) as cnt
       FROM duplicate_links
       WHERE (source_complaint_id = ? OR target_complaint_id = ?)
         AND status != 'dismissed'`,
    )
    .get(complaintId, complaintId) as { cnt: number };
  return row?.cnt ?? 0;
}

export function getComplaintForIntelligence(
  complaintId: number,
): RawComplaintRow | undefined {
  const db = getDb();
  return db
    .prepare('SELECT * FROM complaints WHERE id = ?')
    .get(complaintId) as RawComplaintRow | undefined;
}
