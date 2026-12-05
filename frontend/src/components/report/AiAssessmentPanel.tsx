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
    <div className="rounded-2xl border border-teal-400/25 border-t-teal-200/40 bg-white/5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_50px_-15px_rgba(2,6,23,0.75)]">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl border-b border-white/10 bg-teal-500/10 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-teal-300" />
          <h3 className="text-sm font-semibold text-white">{title}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-medium text-slate-300">
            Model: {analysis.model_used}
          </span>
          <span className="rounded-md border border-teal-400/35 bg-teal-500/15 px-2 py-0.5 font-semibold text-teal-200">
            Confidence: {confidencePct}%
          </span>
          <PriorityBadge priority={analysis.severity} />
        </div>
      </div>

      <div className="space-y-4 p-5 text-sm">
        {analysis.requires_human_review ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/15 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <span className="font-semibold">Human Review Recommended: </span>
              AI provisional assessments are advisory only and should be verified
              against citizen-submitted facts before field escalation.
            </div>
          </div>
        ) : null}

        {analysis.risk_assessment.guardrail_applied &&
        analysis.risk_assessment.guardrail_note ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-400/30 bg-sky-500/15 p-3 text-xs text-sky-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
            <div>
              <span className="font-semibold">Priority Guardrail Applied: </span>
              {analysis.risk_assessment.guardrail_note}
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
              Suggested Classification
            </p>
            <p className="mt-1.5 font-medium text-white">
              {analysis.category}
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Recommended Dept: {analysis.department}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
              Provisional Risk Score
            </p>
            <p className="mt-1.5 font-medium text-white">
              {analysis.risk_assessment.score}/100 · Public Danger:{' '}
              {analysis.risk_assessment.public_danger_level}
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Accessibility: {analysis.risk_assessment.accessibility_impact}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-slate-200">
              Potential Public Impact
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {analysis.potential_impact}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-200">
              Recommended Corrective Action
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {analysis.recommended_action}
            </p>
          </div>
        </div>

        {analysis.visual_evidence.length > 0 ? (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Eye className="h-3.5 w-3.5 text-teal-300" />
              <span>Observed Visual Evidence</span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {analysis.visual_evidence.map((ev, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs text-slate-300"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400" />
                  <span>{ev}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {analysis.uncertain_observations.length > 0 ? (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
              <span>Uncertain Observations / Verification Needed</span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {analysis.uncertain_observations.map((item, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-amber-400/20 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {analysis.audio_extraction ? (
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                <Languages className="h-3.5 w-3.5 text-teal-300" />
                <span>Voice Complaint Extraction</span>
              </div>
              <span className="rounded border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200">
                Spoken Language: {analysis.audio_extraction.original_language}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-200">
              <span className="font-semibold">Transcript / Summary: </span>
              {analysis.audio_extraction.transcript_or_summary}
            </p>
            {analysis.audio_extraction.mentioned_location ? (
              <p className="mt-1 text-xs text-slate-300">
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
