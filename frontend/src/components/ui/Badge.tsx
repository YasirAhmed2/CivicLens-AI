import type { AiStatus, ComplaintStatus, SeverityLevel } from '../../types/civic';

const PRIORITY_STYLES: Record<SeverityLevel, string> = {
  Critical: 'bg-red-500/15 text-red-300 border-red-400/30',
  High: 'bg-orange-500/15 text-orange-300 border-orange-400/30',
  Medium: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
};

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  Submitted: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  'Under Review': 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
  Assigned: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
  'In Progress': 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  Resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  Rejected: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
};

const AI_STATUS_STYLES: Record<AiStatus, { label: string; style: string }> = {
  analyzed: {
    label: 'AI Analyzed',
    style: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
  },
  pending_review: {
    label: 'AI Review Flagged',
    style: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  },
  not_analyzed: {
    label: 'Manual / Pending AI',
    style: 'bg-white/10 text-slate-300 border-white/15',
  },
};

export function PriorityBadge({ priority }: { priority: SeverityLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium backdrop-blur-md ${PRIORITY_STYLES[priority]}`}
    >
      {priority}
    </span>
  );
}

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium backdrop-blur-md ${STATUS_STYLES[status] ?? 'border-white/15 bg-white/10 text-slate-300'}`}
    >
      {status}
    </span>
  );
}

export function OriginBadge({ isSample }: { isSample: boolean }) {
  if (isSample) {
    return (
      <span className="inline-flex items-center rounded-md border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-xs font-medium text-violet-300 backdrop-blur-md">
        Sample Data
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-teal-400/30 bg-teal-500/15 px-2 py-0.5 text-xs font-medium text-teal-300 backdrop-blur-md">
      Citizen Report
    </span>
  );
}

export function AiStatusBadge({ status }: { status: AiStatus }) {
  const cfg = AI_STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium backdrop-blur-md ${cfg.style}`}
    >
      {cfg.label}
    </span>
  );
}
