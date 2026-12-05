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
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172B3A] text-teal-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">
              CivicLens AI
            </div>
            <div className="text-[11px] font-medium text-slate-500">
              {user?.role === 'ADMIN' ? 'Admin Portal' : 'Citizen Portal'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin' || item.to === '/dashboard'}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2.5 border-t border-slate-200 p-4">
        {user ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-slate-900">
                {user.full_name}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  user.role === 'ADMIN'
                    ? 'bg-[#172B3A] text-white'
                    : 'bg-teal-100 text-teal-800'
                }`}
              >
                {user.role}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {user.email}
            </p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        ) : null}

        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <Home className="h-3.5 w-3.5 text-teal-700" />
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
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{navContent}</div>
        </div>
      ) : null}
    </>
  );
}
