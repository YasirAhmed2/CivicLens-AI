import type {
  RiskFactorBreakdown,
  SeverityLevel,
} from '../types/civic.js';
import type { RawGeminiVisualAnalysis } from '../schemas/aiSchemas.js';

const DANGER_POINTS: Record<
  RawGeminiVisualAnalysis['risk_signals']['public_danger_level'],
  number
> = {
  Low: 10,
  Moderate: 24,
  Elevated: 38,
  Severe: 50,
};

function hasHighImpactKeywords(text: string): boolean {
  return /\b(collapse|exposed wire|electrocution|live wire|flood|sinkhole|school|hospital|blocked road|impassable|wheelchair|sewage|overflow|accident|fire|gas|injury|child|emergency)\b/i.test(
    text,
  );
}

/**
 * Computes a transparent, guardrail-backed provisional priority.
 * Prevents the model from arbitrarily assigning Critical priority without
 * corroborated visual indicators, severe public danger, and sufficient confidence.
 */
export function computeProvisionalPriority(
  analysis: RawGeminiVisualAnalysis,
  hasImageEvidence: boolean,
  citizenDescription?: string,
): {
  provisional_priority: SeverityLevel;
  requires_human_review: boolean;
  risk_assessment: RiskFactorBreakdown;
} {
  const { risk_signals, confidence, severity } = analysis;
  const uncertaintyList = [
    ...new Set([
      ...risk_signals.uncertainty_factors,
      ...analysis.uncertain_observations,
    ]),
  ];

  let score = DANGER_POINTS[risk_signals.public_danger_level];

  const indicatorCount = risk_signals.visible_severity_indicators.length;
  score += Math.min(indicatorCount * 7, 21);

  if (hasHighImpactKeywords(risk_signals.accessibility_impact)) {
    score += 12;
  } else if (risk_signals.accessibility_impact.trim().length > 15) {
    score += 6;
  }

  const combinedCitizenText = `${risk_signals.citizen_reported_impact} ${citizenDescription ?? ''}`;
  if (hasHighImpactKeywords(combinedCitizenText)) {
    score += 12;
  } else if (risk_signals.citizen_reported_impact.trim().length > 15) {
    score += 5;
  }

  // Confidence penalty when evidence is ambiguous or blurry
  if (confidence < 0.6) {
    score -= 12;
  } else if (confidence < 0.75) {
    score -= 5;
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  let provisional: SeverityLevel;
  if (clampedScore >= 78) {
    provisional = 'Critical';
  } else if (clampedScore >= 56) {
    provisional = 'High';
  } else if (clampedScore >= 32) {
    provisional = 'Medium';
  } else {
    provisional = 'Low';
  }

  let guardrailApplied = false;
  let guardrailNote: string | null = null;

  // Guardrail 1: Critical priority requires Severe public danger, >=0.72 confidence,
  // and concrete visible evidence (or corroborating high-confidence multimodal evidence).
  if (provisional === 'Critical' || severity === 'Critical') {
    const passesCriticalThreshold =
      risk_signals.public_danger_level === 'Severe' &&
      confidence >= 0.72 &&
      (hasImageEvidence
        ? risk_signals.visible_severity_indicators.length >= 1
        : true);

    if (!passesCriticalThreshold) {
      provisional = 'High';
      guardrailApplied = true;
      guardrailNote =
        'Critical priority downgraded to provisional High: Critical status requires Severe public danger, >=72% AI confidence, and corroborated severity indicators.';
    }
  }

  // Guardrail 2: Very low confidence caps automated escalation at Medium until human review
  if (confidence < 0.5 && (provisional === 'Critical' || provisional === 'High')) {
    provisional = 'Medium';
    guardrailApplied = true;
    guardrailNote =
      'Provisional priority capped at Medium due to low AI confidence (<50%). Human inspection required.';
  }

  const requiresHumanReview =
    analysis.requires_human_review ||
    guardrailApplied ||
    confidence < 0.75 ||
    uncertaintyList.length > 0 ||
    provisional === 'Critical' ||
    provisional === 'High';

  return {
    provisional_priority: provisional,
    requires_human_review: requiresHumanReview,
    risk_assessment: {
      visible_severity_indicators: risk_signals.visible_severity_indicators,
      public_danger_level: risk_signals.public_danger_level,
      accessibility_impact: risk_signals.accessibility_impact,
      citizen_reported_impact: risk_signals.citizen_reported_impact,
      uncertainty_factors: uncertaintyList,
      confidence: Number(confidence.toFixed(2)),
      provisional_priority: provisional,
      raw_model_severity: severity,
      guardrail_applied: guardrailApplied,
      guardrail_note: guardrailNote,
      score: clampedScore,
    },
  };
}
