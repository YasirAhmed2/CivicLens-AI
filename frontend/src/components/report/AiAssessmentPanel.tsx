import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  HelpCircle,
  Languages,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { StructuredCivicAnalysis } from '../../types/civic';
import { PriorityBadge } from '../ui/Badge';

interface AiAssessmentPanelProps {
  analysis: StructuredCivicAnalysis;
  title?: string;
}

export function AiAssessmentPanel({
  analysis,
  title = 'Gemini AI Provisional Assessment (Advisory)',
}: AiAssessmentPanelProps) {
  const confidencePct = Math.round(analysis.confidence * 100);

  return (
    <div className="rounded-xl border border-[#C3DBD0] bg-white/95 backdrop-blur-md shadow-[0_8px_24px_-12px_rgba(20,92,70,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#DCE5DF] bg-[#EAF3EE]/70 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#145C46]" />
          <h3 className="text-sm font-semibold text-[#172B3A]">{title}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md border border-[#DCE5DF] bg-white px-2 py-0.5 font-medium text-slate-600">
            Model: {analysis.model_used}
          </span>
          <span className="rounded-md border border-[#C3DBD0] bg-white px-2 py-0.5 font-semibold text-[#145C46]">
            Confidence: {confidencePct}%
          </span>
          <PriorityBadge priority={analysis.severity} />
        </div>
      </div>

      <div className="space-y-4 p-5 text-sm">
        {analysis.requires_human_review ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <span className="font-semibold">Human Review Recommended: </span>
              AI provisional assessments are advisory only and should be verified
              against citizen-submitted facts before field escalation.
            </div>
          </div>
        ) : null}

        {analysis.risk_assessment.guardrail_applied &&
        analysis.risk_assessment.guardrail_note ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <div>
              <span className="font-semibold">Priority Guardrail Applied: </span>
              {analysis.risk_assessment.guardrail_note}
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-[#F8FAF7] p-3.5">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Suggested Classification
            </p>
            <p className="mt-1.5 font-medium text-[#172B3A]">
              {analysis.category}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Recommended Dept: {analysis.department}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#F8FAF7] p-3.5">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Provisional Risk Score
            </p>
            <p className="mt-1.5 font-medium text-[#172B3A]">
              {analysis.risk_assessment.score}/100 · Public Danger:{' '}
              {analysis.risk_assessment.public_danger_level}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Accessibility: {analysis.risk_assessment.accessibility_impact}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-slate-700">
              Potential Public Impact
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {analysis.potential_impact}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-700">
              Recommended Corrective Action
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {analysis.recommended_action}
            </p>
          </div>
        </div>

        {analysis.visual_evidence.length > 0 ? (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Eye className="h-3.5 w-3.5 text-[#145C46]" />
              <span>Observed Visual Evidence</span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {analysis.visual_evidence.map((ev, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs text-slate-600"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#145C46]" />
                  <span>{ev}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {analysis.uncertain_observations.length > 0 ? (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
              <HelpCircle className="h-3.5 w-3.5 text-amber-600" />
              <span>Uncertain Observations / Verification Needed</span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {analysis.uncertain_observations.map((item, idx) => (
                <li
                  key={idx}
                  className="rounded-md bg-amber-50/70 px-2.5 py-1 text-xs text-amber-900"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {analysis.audio_extraction ? (
          <div className="rounded-lg border border-slate-200 bg-[#F8FAF7] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
                <Languages className="h-3.5 w-3.5 text-[#145C46]" />
                <span>Voice Complaint Extraction</span>
              </div>
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                Spoken Language: {analysis.audio_extraction.original_language}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-700">
              <span className="font-semibold">Transcript / Summary: </span>
              {analysis.audio_extraction.transcript_or_summary}
            </p>
            {analysis.audio_extraction.mentioned_location ? (
              <p className="mt-1 text-xs text-slate-600">
                <span className="font-semibold">Mentioned Location: </span>
                {analysis.audio_extraction.mentioned_location}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
