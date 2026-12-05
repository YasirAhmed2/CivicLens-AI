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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-64">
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
