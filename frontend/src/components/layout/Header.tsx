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
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-base font-semibold text-slate-900 sm:text-lg">
              {title}
            </h1>
            {subtitle ? (
              <p className="text-xs text-slate-500">{subtitle}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {aiHealth && user?.role === 'ADMIN' ? (
            <Link
              to="/settings"
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex ${
                aiHealth.configured
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#145C46] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#104A38]"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Report Issue</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
