import { LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const LANDING_NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#solutions', label: 'Solutions' },
  { href: '#features', label: 'Features' },
  { href: '#about', label: 'About' },
] as const;

export function CivicLogoMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_0_12px_rgba(20,184,166,0.45)]"
    >
      <rect width="32" height="32" rx="8" fill="url(#civicLogoGrad)" />
      <rect
        x="0.5"
        y="0.5"
        width="31"
        height="31"
        rx="7.5"
        stroke="rgba(255,255,255,0.28)"
      />
      <path
        d="M16 7C12.134 7 9 10.05 9 13.812C9 18.75 16 25 16 25C16 25 23 18.75 23 13.812C23 10.05 19.866 7 16 7Z"
        stroke="#ECFDF5"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="13.5" r="2.6" fill="#99F6E4" />
      <defs>
        <linearGradient
          id="civicLogoGrad"
          x1="0"
          y1="0"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#14B8A6" />
          <stop offset="1" stopColor="#0F766E" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const dashboardPath = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060a13]/70 backdrop-blur-xl shadow-[0_10px_30px_rgba(2,6,23,0.5)]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Left: Wordmark + Logo */}
        <Link
          to="/"
          className="group flex items-center gap-2.5 focus:outline-none"
          aria-label="CivicLens AI home"
        >
          <CivicLogoMark />
          <span className="font-editorial text-lg font-bold tracking-tight text-white transition-colors group-hover:text-teal-300">
            CivicLens AI
          </span>
        </Link>

        {/* Center: Desktop nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {LANDING_NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-slate-300 transition-all duration-200 hover:-translate-y-0.5 hover:text-teal-300"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Sign in / Dashboard + Primary CTA */}
        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              <Link
                to={dashboardPath}
                className="btn-glass-secondary rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-100"
              >
                {user.role === 'ADMIN' ? 'Admin Portal' : 'My Dashboard'}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="btn-glass-secondary rounded-xl px-4 py-2 text-sm font-semibold text-slate-100"
            >
              Sign in
            </Link>
          )}
          <Link
            to="/report"
            className="btn-glass-primary rounded-xl px-4 py-2 text-sm font-semibold text-white"
          >
            Report an issue
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="btn-glass-secondary inline-flex items-center justify-center rounded-xl p-2 text-slate-100 lg:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen ? (
        <div className="border-t border-white/10 bg-[#070b14]/90 px-4 py-4 backdrop-blur-2xl lg:hidden">
          <nav className="flex flex-col space-y-2">
            {LANDING_NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-teal-300"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-4">
            {user ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="btn-glass-secondary w-full rounded-xl px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                  {user.role === 'ADMIN' ? 'Admin Portal' : 'My Dashboard'}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-center text-sm font-medium text-slate-300 hover:bg-white/10"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="btn-glass-secondary w-full rounded-xl px-4 py-2.5 text-center text-sm font-semibold text-white"
              >
                Sign in
              </Link>
            )}
            <Link
              to="/report"
              onClick={() => setMobileOpen(false)}
              className="btn-glass-primary w-full rounded-xl px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Report an issue
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
