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
      className="shrink-0"
    >
      <rect width="32" height="32" rx="6" fill="#145C46" />
      <path
        d="M16 7C12.134 7 9 10.05 9 13.812C9 18.75 16 25 16 25C16 25 23 18.75 23 13.812C23 10.05 19.866 7 16 7Z"
        stroke="#F8FAF7"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="13.5" r="2.6" fill="#DCEDE5" />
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
    <header className="sticky top-0 z-40 border-b border-[#DCE5DF] bg-[#F8FAF7]/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Left: Wordmark + Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 focus:outline-none"
          aria-label="CivicLens AI home"
        >
          <CivicLogoMark />
          <span className="font-editorial text-lg font-bold tracking-tight text-[#172B3A]">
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
              className="text-sm font-medium text-[#667085] transition-colors hover:text-[#172B3A]"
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
                className="rounded-md px-3.5 py-2 text-sm font-semibold text-[#172B3A] transition-colors hover:bg-[#DCEDE5]/60"
              >
                {user.role === 'ADMIN' ? 'Admin Portal' : 'My Dashboard'}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-2 text-xs font-semibold text-[#667085] hover:bg-white hover:text-[#172B3A]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="rounded-md px-3.5 py-2 text-sm font-semibold text-[#172B3A] transition-colors hover:bg-[#DCEDE5]/60"
            >
              Sign in
            </Link>
          )}
          <Link
            to="/report"
            className="rounded-md bg-[#145C46] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#104A38]"
          >
            Report an issue
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-md border border-[#DCE5DF] bg-white p-2 text-[#172B3A] hover:bg-[#DCEDE5]/40 lg:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen ? (
        <div className="border-t border-[#DCE5DF] bg-[#F8FAF7] px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-2">
            {LANDING_NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-[#172B3A] hover:bg-[#DCEDE5]/50"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-[#DCE5DF] pt-4">
            {user ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="w-full rounded-md border border-[#172B3A]/20 bg-white px-4 py-2.5 text-center text-sm font-semibold text-[#172B3A]"
                >
                  {user.role === 'ADMIN' ? 'Admin Portal' : 'My Dashboard'}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="w-full rounded-md border border-[#DCE5DF] bg-white px-4 py-2 text-center text-sm font-medium text-[#667085]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="w-full rounded-md border border-[#172B3A]/20 bg-white px-4 py-2.5 text-center text-sm font-semibold text-[#172B3A]"
              >
                Sign in
              </Link>
            )}
            <Link
              to="/report"
              onClick={() => setMobileOpen(false)}
              className="w-full rounded-md bg-[#145C46] px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Report an issue
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
