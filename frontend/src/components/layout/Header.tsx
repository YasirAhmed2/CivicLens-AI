import { FilePlus2, Menu, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { AiHealthStatus } from '../../types/civic';

interface HeaderProps {
  title: string;
  subtitle?: string;
  aiHealth: AiHealthStatus | null;
  onOpenMobileNav: () => void;
}

export function Header({
  title,
  subtitle,
  aiHealth,
  onOpenMobileNav,
}: HeaderProps) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#070b14]/65 backdrop-blur-xl shadow-[0_8px_32px_rgba(2,6,23,0.45)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="btn-glass-secondary rounded-lg p-2 text-slate-200 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-base font-semibold text-white sm:text-lg">
              {title}
            </h1>
            {subtitle ? (
              <p className="text-xs text-slate-400">{subtitle}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {aiHealth && user?.role === 'ADMIN' ? (
            <Link
              to="/settings"
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 sm:inline-flex ${
                aiHealth.configured
                  ? 'border-teal-400/35 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25'
                  : 'border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
              title={
                aiHealth.configured
                  ? `Gemini configured (${aiHealth.model})`
                  : 'GEMINI_API_KEY not configured on server'
              }
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {aiHealth.configured
                  ? `Gemini: ${aiHealth.model}`
                  : 'Gemini Key Required'}
              </span>
            </Link>
          ) : null}

          <Link
            to="/report"
            className="btn-glass-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Report Issue</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
