import {
  AlertOctagon,
  Ban,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Database,
  Info,
  MapPinOff,
  RefreshCw,
  Timer,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ComplaintModerationModal,
  type ModerationAction,
  type ModerationTarget,
} from '../components/admin/ComplaintModerationModal';
import { AppLayout } from '../components/layout/AppLayout';
import { CivicMap } from '../components/map/CivicMap';
import { OriginBadge, PriorityBadge, StatusBadge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { civicApi } from '../services/api';
import type {
  AdminNotificationRecord,
  ComplaintStatus,
  DashboardAnalyticsPayload,
  DashboardMapPayload,
  SeverityLevel,
} from '../types/civic';

const PRIORITY_CHART_COLORS: Record<SeverityLevel, string> = {
  Critical: '#dc2626',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#16a34a',
};

const STATUS_CHART_COLORS: Record<ComplaintStatus, string> = {
  Submitted: '#0284c7',
  'Under Review': '#4f46e5',
  Assigned: '#7c3aed',
  'In Progress': '#d97706',
  Resolved: '#059669',
  Rejected: '#e11d48',
};

function formatResolutionHours(hours: number | null): string {
  if (hours === null) return 'Insufficient data';
  if (hours < 24) return `${hours}h`;
  return `${(hours / 24).toFixed(1)}d`;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
            <div className="mt-2 h-2.5 w-32 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="h-80 rounded-xl border border-slate-200 bg-white lg:col-span-2" />
        <div className="h-80 rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [includeSample, setIncludeSample] = useState(true);
  const [analytics, setAnalytics] = useState<DashboardAnalyticsPayload | null>(
    null,
  );
  const [mapData, setMapData] = useState<DashboardMapPayload | null>(null);
  const [notifications, setNotifications] = useState<AdminNotificationRecord[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moderationNotice, setModerationNotice] = useState<string | null>(null);
  const [moderationModal, setModerationModal] = useState<{
    open: boolean;
    action: ModerationAction;
    target: ModerationTarget | null;
  }>({ open: false, action: 'reject', target: null });

  useEffect(() => {
    let active = true;
    civicApi
      .getSettings()
      .then((settings) => {
        if (active) setIncludeSample(settings.show_sample_data);
      })
      .catch(() => {
        // Default gracefully
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, mapRes, notifRes] = await Promise.all([
        civicApi.getDashboardAnalytics(includeSample),
        civicApi.getDashboardMap(includeSample),
        civicApi.getNotifications(false),
      ]);
      setAnalytics(analyticsRes);
      setMapData(mapRes);
      setNotifications(notifRes.notifications);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load dashboard data.',
      );
    } finally {
      setLoading(false);
    }
  }, [includeSample]);

  const handleAcknowledge = async (notifId: number) => {
    try {
      await civicApi.acknowledgeNotification(notifId);
      setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    } catch {
      // Keep UI resilient
    }
  };

  const handleModerationSuccess = (
    action: ModerationAction,
    target: ModerationTarget,
    reason: string,
  ) => {
    setModerationNotice(
      action === 'delete'
        ? `Deleted complaint ${target.ticket_id} (Reason: ${reason}).`
        : `Marked complaint ${target.ticket_id} as Rejected (Reason: ${reason}).`,
    );
    void loadDashboard();
  };

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <AppLayout
      title="Administrative Dashboard"
      subtitle="Live civic analytics, geographic distribution, and workflow status across SQLite records"
    >
      <div className="space-y-6">
        {moderationNotice ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{moderationNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setModerationNotice(null)}
              className="font-semibold text-emerald-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}
        {/* Dataset transparency toggle bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <Info className="h-4 w-4 shrink-0 text-teal-700" />
            <span>
              {includeSample ? (
                <>
                  Displaying{' '}
                  <strong className="text-slate-900">
                    {analytics?.dataset_counts.real_count ?? 0} real citizen
                    submission(s)
                  </strong>{' '}
                  +{' '}
                  <strong className="text-violet-700">
                    {analytics?.dataset_counts.sample_count ?? 0} labeled sample
                    record(s)
                  </strong>
                  .
                </>
              ) : (
                <>
                  Displaying{' '}
                  <strong className="text-slate-900">
                    {analytics?.dataset_counts.real_count ?? 0} real SQLite
                    citizen submission(s) only
                  </strong>
                  .
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIncludeSample((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                includeSample
                  ? 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100'
                  : 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>
                {includeSample ? 'Sample Data: Included' : 'Real Records Only'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Refresh dashboard"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Retry
            </button>
          </div>
        ) : null}

        {/* Automation Notifications & CivicLens Copilot Strip */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="Automation Alerts & Human Review Queue"
              subtitle="Priority reviews, duplicate warnings, and pending department approvals"
              action={
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  <Bell className="h-3.5 w-3.5 text-teal-700" />
                  {notifications.length} active
                </span>
              }
            />
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">
                  No unacknowledged priority reviews, duplicate warnings, or
                  pending routing alerts.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            n.severity === 'critical'
                              ? 'bg-rose-100 text-rose-700'
                              : n.severity === 'high'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {n.notification_type.replace('_', ' ')}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {n.title}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{n.message}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {n.complaint_id ? (
                        <Link
                          to={`/issues/${n.complaint_id}`}
                          className="rounded border border-slate-200 bg-white px-2.5 py-1 font-semibold text-teal-700 hover:bg-teal-50"
                        >
                          Review
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void handleAcknowledge(n.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 font-medium text-slate-600 hover:bg-slate-100"
                      >
                        <Check className="h-3 w-3" />
                        Ack
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="flex flex-col justify-between border-teal-400/25 border-t-teal-200/40 bg-teal-500/10 text-white">
            <div className="p-5">
              <div className="flex items-center gap-2 text-teal-300">
                <Bot className="h-5 w-5" />
                <span className="text-xs font-semibold tracking-wide uppercase">
                  CivicLens Copilot
                </span>
              </div>
              <h3 className="mt-2 text-base font-semibold text-white">
                Ask Live Operational Questions
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Query SQLite records via grounded Gemini function calling or
                generate today&apos;s civic operations briefing.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-white/10 px-5 py-3.5">
              <Link
                to="/assistant"
                className="btn-glass-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
              >
                <Bot className="h-3.5 w-3.5" />
                Open Copilot
              </Link>
            </div>
          </Card>
        </div>

        {loading && !analytics ? (
          <DashboardSkeleton />
        ) : analytics ? (
          <>
            {/* 5 KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard
                label="Total Complaints"
                value={analytics.kpis.total_complaints}
                helper={`${analytics.dataset_counts.real_count} real · ${analytics.dataset_counts.sample_count} sample`}
                icon={ClipboardList}
                tone="navy"
              />
              <StatCard
                label="Pending Complaints"
                value={analytics.kpis.pending_complaints}
                helper="Submitted through In Progress"
                icon={Clock}
                tone="teal"
              />
              <StatCard
                label="High & Critical"
                value={analytics.kpis.high_and_critical_complaints}
                helper="Priority escalation queue"
                icon={AlertOctagon}
                tone="rose"
              />
              <StatCard
                label="Resolved"
                value={analytics.kpis.resolved_complaints}
                helper={`${analytics.kpis.rejected_complaints} rejected`}
                icon={CheckCircle2}
                tone="emerald"
              />
              <StatCard
                label="Avg Resolution Time"
                value={formatResolutionHours(
                  analytics.kpis.average_resolution_hours,
                )}
                helper={
                  analytics.kpis.average_resolution_hours !== null
                    ? `From ${analytics.kpis.resolved_timestamp_samples} resolved ticket(s)`
                    : 'Needs ≥2 timestamped resolutions'
                }
                icon={Timer}
                tone="amber"
              />
            </div>

            {analytics.kpis.total_complaints === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  No citizen complaints submitted yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Submit a civic issue on the Report page or toggle &ldquo;Real
                  Records Only&rdquo; to include sample demonstration data.
                </p>
                <Link
                  to="/report"
                  className="mt-4 inline-flex rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Submit First Report
                </Link>
              </Card>
            ) : (
              <>
                {/* Charts Row 1: Category & Priority */}
                <div className="grid gap-6 lg:grid-cols-3">
                  <Card className="lg:col-span-2">
                    <CardHeader
                      title="Complaints by Category"
                      subtitle="Live distribution across SQLite records"
                    />
                    <div className="h-72 p-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analytics.by_category}
                          margin={{ top: 8, right: 16, left: -12, bottom: 24 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.10)"
                          />
                          <XAxis
                            dataKey="category"
                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                            axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                            tickLine={false}
                            interval={0}
                            angle={-15}
                            textAnchor="end"
                            height={54}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'rgba(10, 16, 30, 0.92)',
                              backdropFilter: 'blur(16px)',
                              borderRadius: '12px',
                              borderColor: 'rgba(255,255,255,0.16)',
                              color: '#f1f5f9',
                              fontSize: '12px',
                            }}
                          />
                          <Bar
                            dataKey="count"
                            name="Complaints"
                            fill="#14b8a6"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  <Card>
                    <CardHeader
                      title="Priority Distribution"
                      subtitle="Critical (Red) · High (Orange) · Medium (Yellow) · Low (Green)"
                    />
                    <div className="h-72 p-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics.by_priority}
                            dataKey="count"
                            nameKey="priority"
                            cx="50%"
                            cy="45%"
                            innerRadius={48}
                            outerRadius={78}
                            paddingAngle={3}
                          >
                            {analytics.by_priority.map((entry) => (
                              <Cell
                                key={entry.priority}
                                fill={PRIORITY_CHART_COLORS[entry.priority]}
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'rgba(10, 16, 30, 0.92)',
                              backdropFilter: 'blur(16px)',
                              borderRadius: '12px',
                              borderColor: 'rgba(255,255,255,0.16)',
                              color: '#f1f5f9',
                              fontSize: '12px',
                            }}
                          />
                          <Legend
                            verticalAlign="bottom"
                            iconSize={10}
                            wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                </div>

                {/* Charts Row 2: Department & Status */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card>
                    <CardHeader
                      title="Complaints by Department"
                      subtitle="Pending vs resolved workload per municipal department"
                    />
                    <div className="h-80 p-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analytics.by_department}
                          layout="vertical"
                          margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.10)"
                          />
                          <XAxis
                            type="number"
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                            axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                            tickLine={false}
                          />
                          <YAxis
                            type="category"
                            dataKey="department"
                            width={150}
                            tick={{ fontSize: 11, fill: '#cbd5e1' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'rgba(10, 16, 30, 0.92)',
                              backdropFilter: 'blur(16px)',
                              borderRadius: '12px',
                              borderColor: 'rgba(255,255,255,0.16)',
                              color: '#f1f5f9',
                              fontSize: '12px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                          <Bar
                            dataKey="pending"
                            name="Pending"
                            stackId="dept"
                            fill="#38bdf8"
                          />
                          <Bar
                            dataKey="resolved"
                            name="Resolved"
                            stackId="dept"
                            fill="#10b981"
                            radius={[0, 4, 4, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  <Card>
                    <CardHeader
                      title="Complaints by Status"
                      subtitle="Submitted → Under Review → Assigned → In Progress → Resolved / Rejected"
                    />
                    <div className="h-80 p-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analytics.by_status}
                          margin={{ top: 8, right: 16, left: -12, bottom: 16 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.10)"
                          />
                          <XAxis
                            dataKey="status"
                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                            axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'rgba(10, 16, 30, 0.92)',
                              backdropFilter: 'blur(16px)',
                              borderRadius: '12px',
                              borderColor: 'rgba(255,255,255,0.16)',
                              color: '#f1f5f9',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="count" name="Complaints" radius={[6, 6, 0, 0]}>
                            {analytics.by_status.map((entry) => (
                              <Cell
                                key={entry.status}
                                fill={
                                  STATUS_CHART_COLORS[entry.status] ?? '#64748b'
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                </div>

                {/* Interactive Map & Unlocated Complaints */}
                <div className="grid gap-6 lg:grid-cols-3">
                  <Card className="lg:col-span-2">
                    <CardHeader
                      title="Interactive Civic Issue Map"
                      subtitle="Citizen-provided coordinates only (never invented)"
                    />
                    <div className="p-4">
                      <CivicMap
                        points={mapData?.markers ?? []}
                        heightClass="h-80"
                        onSelectMarker={(id) => navigate(`/issues/${id}`)}
                      />
                    </div>
                  </Card>

                  <Card>
                    <CardHeader
                      title="Complaints Without GPS Coordinates"
                      subtitle="Listed separately when latitude/longitude are unavailable"
                    />
                    <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                      {mapData && mapData.unlocated_complaints.length > 0 ? (
                        mapData.unlocated_complaints.map((item) => (
                          <Link
                            key={item.id}
                            to={`/issues/${item.id}`}
                            className="block px-4 py-3 hover:bg-slate-50"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-teal-700">
                                {item.ticket_id}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                <MapPinOff className="h-3 w-3" />
                                Location unavailable
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-medium text-slate-900">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {item.category} · {item.priority} · {item.status}
                            </p>
                          </Link>
                        ))
                      ) : (
                        <div className="p-6 text-center text-xs text-slate-500">
                          All displayed complaints currently include valid
                          citizen-submitted GPS coordinates.
                        </div>
                      )}
                    </div>
                  </Card>
                </div>

                {/* Recent Complaints */}
                <Card>
                  <CardHeader
                    title="Recent Complaints"
                    subtitle="Latest records from SQLite"
                    action={
                      <Link
                        to="/issues"
                        className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                      >
                        Open Issue Management &rarr;
                      </Link>
                    }
                  />
                  <div className="divide-y divide-slate-100">
                    {analytics.recent_complaints.map((item) => (
                      <Link
                        key={item.id}
                        to={`/issues/${item.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-500">
                              {item.ticket_id}
                            </span>
                            <OriginBadge isSample={item.is_sample} />
                            <span className="truncate text-sm font-medium text-slate-900">
                              {item.title}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {item.category} ·{' '}
                            {item.latitude !== null && item.longitude !== null
                              ? item.location
                              : `${item.location || 'Address provided'} (GPS: Location unavailable)`}{' '}
                            · {item.department}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <PriorityBadge priority={item.priority} />
                          <StatusBadge status={item.status} />
                          {item.status !== 'Rejected' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setModerationModal({
                                  open: true,
                                  action: 'reject',
                                  target: {
                                    id: item.id,
                                    ticket_id: item.ticket_id,
                                    title: item.title,
                                    status: item.status,
                                  },
                                });
                              }}
                              title="Reject complaint with reason"
                              className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <Ban className="h-3 w-3" />
                              Reject
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setModerationModal({
                                open: true,
                                action: 'delete',
                                target: {
                                  id: item.id,
                                  ticket_id: item.ticket_id,
                                  title: item.title,
                                  status: item.status,
                                },
                              });
                            }}
                            title="Delete complaint with reason"
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </Link>
                    ))}
                  </div>
                </Card>
              </>
            )}
          </>
        ) : null}
      </div>

      <ComplaintModerationModal
        open={moderationModal.open}
        action={moderationModal.action}
        target={moderationModal.target}
        adminName={user?.full_name}
        onClose={() =>
          setModerationModal((prev) => ({ ...prev, open: false }))
        }
        onSuccess={handleModerationSuccess}
      />
    </AppLayout>
  );
}
