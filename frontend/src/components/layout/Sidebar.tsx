import {
  Activity,
  Bot,
  FilePlus2,
  FolderKanban,
  Home,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard },
  { to: '/report', label: 'Report a Civic Issue', icon: FilePlus2 },
  { to: '/issues', label: 'Issue Management', icon: FolderKanban },
  { to: '/intelligence', label: 'Civic Intelligence', icon: Activity },
  { to: '/assistant', label: 'CivicLens Copilot', icon: Bot },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

const CITIZEN_NAV_ITEMS = [
  { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
  { to: '/report', label: 'Report a Civic Issue', icon: FilePlus2 },
] as const;

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems =
    user?.role === 'ADMIN' ? ADMIN_NAV_ITEMS : CITIZEN_NAV_ITEMS;

  const handleLogout = async () => {
    await logout();
    onCloseMobile();
    navigate('/login', { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col border-r border-white/10 bg-white/5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-400/35 border-t-teal-200/50 bg-teal-500/20 text-teal-300 shadow-[0_0_20px_rgba(20,184,166,0.28)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">
              CivicLens AI
            </div>
            <div className="text-[11px] font-medium text-slate-400">
              {user?.role === 'ADMIN' ? 'Admin Portal' : 'Citizen Portal'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin' || item.to === '/dashboard'}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 hover:translate-x-0.5 ${
                  isActive
                    ? 'border-teal-400/35 border-t-teal-200/45 bg-teal-500/15 text-teal-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_8px_20px_-8px_rgba(20,184,166,0.4)]'
                    : 'border-transparent text-slate-300 hover:border-white/10 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2.5 border-t border-white/10 p-4">
        {user ? (
          <div className="rounded-xl border border-white/10 border-t-white/20 bg-white/5 p-3 backdrop-blur-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-white">
                {user.full_name}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  user.role === 'ADMIN'
                    ? 'border-indigo-400/35 bg-indigo-500/20 text-indigo-200'
                    : 'border-teal-400/35 bg-teal-500/20 text-teal-200'
                }`}
              >
                {user.role}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {user.email}
            </p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="btn-glass-secondary mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        ) : null}

        <Link
          to="/"
          onClick={onCloseMobile}
          className="btn-glass-secondary flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-200"
        >
          <Home className="h-3.5 w-3.5 text-teal-300" />
          <span>Public Website Home</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#070b14]/90 backdrop-blur-2xl">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
