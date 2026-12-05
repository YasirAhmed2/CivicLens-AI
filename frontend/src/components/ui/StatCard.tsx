import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: number | string;
  helper?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'teal' | 'amber' | 'rose' | 'emerald';
}

const TONE_MAP = {
  navy: 'border border-white/15 bg-white/10 text-slate-200',
  teal: 'border border-teal-400/30 bg-teal-500/15 text-teal-300',
  amber: 'border border-amber-400/30 bg-amber-500/15 text-amber-300',
  rose: 'border border-rose-400/30 bg-rose-500/15 text-rose-300',
  emerald: 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
} as const;

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = 'navy',
}: StatCardProps) {
  return (
    <div className="glass-interactive rounded-2xl border border-white/10 border-t-white/25 bg-white/5 p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_18px_40px_-15px_rgba(2,6,23,0.7)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-white">
            {value}
          </p>
          {helper ? (
            <p className="mt-1 text-xs text-slate-400">{helper}</p>
          ) : null}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl backdrop-blur-md transition-transform duration-300 group-hover:scale-105 ${TONE_MAP[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}
