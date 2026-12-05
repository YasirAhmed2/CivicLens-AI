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
    <div className="relative min-h-screen overflow-x-hidden bg-[#F7F9F7] text-[#172B3A]">
      {/* Subtle architectural daylight tint behind frosted layout panels */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute -top-32 right-0 h-[28rem] w-[28rem] rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(20,92,70,0.08) 0%, rgba(220,237,229,0.22) 55%, transparent 78%)',
          }}
        />
        <div
          className="absolute -bottom-32 left-1/4 h-[26rem] w-[26rem] rounded-full blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(23,43,58,0.06) 0%, rgba(226,232,240,0.20) 55%, transparent 78%)',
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
