import { useEffect, useState, type ReactNode } from 'react';
import { civicApi } from '../../services/api';
import type { AiHealthStatus } from '../../types/civic';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

interface AppLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AppLayout({ title, subtitle, children }: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [aiHealth, setAiHealth] = useState<AiHealthStatus | null>(null);

  useEffect(() => {
    let active = true;
    civicApi
      .getAiHealth(false)
      .then((res) => {
        if (active) setAiHealth(res);
      })
      .catch(() => {
        // Keep header resilient if backend is still starting
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="civic-dark-shell relative min-h-screen overflow-x-hidden bg-[#060a13] text-slate-100">
      {/* Blurred radial gradient orbs behind glass containers */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="animate-orb-a absolute -top-28 -left-16 h-[28rem] w-[28rem] rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(20,184,166,0.24) 0%, rgba(16,185,129,0.08) 55%, transparent 75%)',
          }}
        />
        <div
          className="animate-orb-b absolute top-1/4 -right-24 h-[32rem] w-[32rem] rounded-full blur-[140px]"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.20) 0%, rgba(99,102,241,0.10) 55%, transparent 78%)',
          }}
        />
        <div
          className="animate-orb-a absolute -bottom-32 left-1/3 h-[26rem] w-[26rem] rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(16,185,129,0.18) 0%, rgba(14,165,233,0.08) 55%, transparent 78%)',
          }}
        />
      </div>

      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="relative z-10 lg:pl-64">
        <Header
          title={title}
          subtitle={subtitle}
          aiHealth={aiHealth}
          onOpenMobileNav={() => setMobileOpen(true)}
        />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
