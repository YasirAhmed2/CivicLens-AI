import type { AiStatus, ComplaintStatus, SeverityLevel } from '../../types/civic';

const PRIORITY_STYLES: Record<SeverityLevel, string> = {
  Critical: 'bg-red-50 text-red-700 border-red-200',
  High: 'bg-orange-50 text-orange-800 border-orange-200',
  Medium: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  Submitted: 'bg-sky-50 text-sky-700 border-sky-200',
  'Under Review': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Assigned: 'bg-violet-50 text-violet-700 border-violet-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const AI_STATUS_STYLES: Record<AiStatus, { label: string; style: string }> = {
  analyzed: {
    label: 'AI Analyzed',
    style: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  pending_review: {
    label: 'AI Review Flagged',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  not_analyzed: {
    label: 'Manual / Pending AI',
    style: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function PriorityBadge({ priority }: { priority: SeverityLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[priority]}`}
    >
      {priority}
    </span>
  );
}

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200'}`}
    >
      {status}
    </span>
  );
}

export function OriginBadge({ isSample }: { isSample: boolean }) {
  if (isSample) {
    return (
      <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">
        Sample Data
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-[#C3DBD0] bg-[#EAF3EE] px-2 py-0.5 text-xs font-medium text-[#145C46]">
      Citizen Report
    </span>
  );
}

export function AiStatusBadge({ status }: { status: AiStatus }) {
  const cfg = AI_STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cfg.style}`}
    >
      {cfg.label}
    </span>
  );
}
