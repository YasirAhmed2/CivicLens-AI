import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: number | string;
  helper?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'teal' | 'amber' | 'rose' | 'emerald';
}

const TONE_MAP = {
  navy: 'border border-slate-200 bg-slate-100/80 text-[#172B3A]',
  teal: 'border border-[#C9DED3] bg-[#EAF3EE] text-[#145C46]',
  amber: 'border border-amber-200 bg-amber-50 text-amber-700',
  rose: 'border border-rose-200 bg-rose-50 text-rose-700',
  emerald: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
} as const;

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = 'navy',
}: StatCardProps) {
  return (
    <div className="glass-interactive rounded-xl border border-[#DCE5DF] bg-white/90 p-5 backdrop-blur-md shadow-[0_6px_22px_-12px_rgba(23,43,58,0.10)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#172B3A]">
            {value}
          </p>
          {helper ? (
            <p className="mt-1 text-xs text-slate-500">{helper}</p>
          ) : null}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${TONE_MAP[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
