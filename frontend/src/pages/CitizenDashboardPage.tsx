import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  MapPin,
  Search,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { PriorityBadge, StatusBadge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { civicApi } from '../services/api';
import type { ComplaintRecord, DashboardStats } from '../types/civic';

export function CitizenDashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  const accessDenied = (location.state as { accessDenied?: string } | null)
    ?.accessDenied;

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      civicApi.getDashboardStats(false),
      civicApi.listComplaints({ search, origin: 'real' }),
    ])
      .then(([statsRes, listRes]) => {
        if (!active) return;
        setStats(statsRes);
        setComplaints(listRes.complaints);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load your complaints.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search]);

  return (
    <AppLayout
      title="My Civic Dashboard"
      subtitle={`Welcome, ${user?.full_name ?? 'Citizen'} — track your submitted issues and status updates`}
    >
      <div className="space-y-6">
        {accessDenied ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{accessDenied}</span>
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="My Submitted Reports"
            value={loading ? '—' : (stats?.summary.total ?? 0)}
            helper="Associated with your citizen account"
            icon={ClipboardList}
            tone="navy"
          />
          <StatCard
            label="Active / In Progress"
            value={loading ? '—' : (stats?.summary.open ?? 0)}
            helper="Submitted, Under Review, Assigned, In Progress"
            icon={Clock}
            tone="teal"
          />
          <StatCard
            label="Resolved"
            value={loading ? '—' : (stats?.summary.resolved ?? 0)}
            helper="Completed municipal resolutions"
            icon={CheckCircle2}
            tone="emerald"
          />
        </div>

        <Card>
          <CardHeader
            title="My Civic Complaints"
            subtitle="Only complaints submitted by your account are visible here"
            action={
              <Link
                to="/report"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#145C46] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#104A38]"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Report New Issue
              </Link>
            }
          />

          <div className="border-b border-slate-100 px-5 py-3">
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search my complaints by ticket or location..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Loading your complaints...
              </div>
            ) : complaints.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  No complaints submitted yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Submit a photograph, voice recording, or description to start
                  tracking an issue.
                </p>
                <Link
                  to="/report"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#145C46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#104A38]"
                >
                  <FilePlus2 className="h-4 w-4" />
                  Submit Your First Complaint
                </Link>
              </div>
            ) : (
              complaints.map((item) => (
                <Link
                  key={item.id}
                  to={`/issues/${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-teal-700">
                        {item.ticket_id}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{item.category}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {item.location}
                      </span>
                      <span>·</span>
                      <span>
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={item.priority} />
                    <StatusBadge status={item.status} />
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
