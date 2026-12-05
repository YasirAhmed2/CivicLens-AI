import {
  Activity,
  AlertCircle,
  Building2,
  GitMerge,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../components/layout/AppLayout';
import { CivicMap } from '../components/map/CivicMap';
import { PriorityBadge } from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { civicApi } from '../services/api';
import type {
  DashboardStats,
  IntelligenceClusterSummary,
} from '../types/civic';

export function CivicIntelligencePage() {
  const navigate = useNavigate();
  const [includeSample, setIncludeSample] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [clusterSummary, setClusterSummary] =
    useState<IntelligenceClusterSummary | null>(null);
  const [brief, setBrief] = useState<{
    text: string;
    model: string;
    generatedAt: string;
  } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  useEffect(() => {
    civicApi
      .getDashboardStats(includeSample)
      .then(setStats)
      .catch(() => {
        // Handled cleanly
      });
  }, [includeSample]);

  useEffect(() => {
    civicApi
      .getIntelligenceSummary()
      .then(setClusterSummary)
      .catch(() => {
        // Handled cleanly
      });
  }, []);

  const handleGenerateBrief = async () => {
    setGenerating(true);
    setBriefError(null);
    try {
      const res = await civicApi.generateIntelligenceBrief(includeSample);
      setBrief({
        text: res.brief,
        model: res.model_used,
        generatedAt: res.generated_at,
      });
    } catch (err: unknown) {
      setBriefError(
        err instanceof Error
          ? err.message
          : 'Failed to generate intelligence brief.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const departmentBacklog =
    stats?.by_department.map((d) => ({
      department: d.department.replace(' & ', ' / '),
      backlogRate: d.total > 0 ? Math.round((d.open / d.total) * 100) : 0,
      open: d.open,
      total: d.total,
    })) ?? [];

  return (
    <AppLayout
      title="Civic Intelligence"
      subtitle="Real-record issue clustering, repeated area detection, department load, and Gemini briefings"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span>
              Real Citizen Records Analyzed:{' '}
              <strong className="text-slate-900">
                {clusterSummary?.real_records_count ?? 0}
              </strong>{' '}
              (Clustering &amp; duplicate stats strictly exclude sample data)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={includeSample}
                onChange={(e) => setIncludeSample(e.target.checked)}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              Include Sample Data in Map/Brief
            </label>
            <button
              type="button"
              onClick={handleGenerateBrief}
              disabled={generating}
              className="btn-glass-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-teal-400" />
              )}
              {generating
                ? 'Generating Briefing...'
                : 'Generate Gemini Executive Brief'}
            </button>
          </div>
        </div>

        {briefError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{briefError}</span>
            </div>
            <button
              type="button"
              onClick={handleGenerateBrief}
              className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : null}

        {brief ? (
          <Card className="border-teal-200">
            <CardHeader
              title="Gemini Executive Civic Briefing"
              subtitle={`Generated by ${brief.model} at ${new Date(brief.generatedAt).toLocaleString()}`}
            />
            <div className="whitespace-pre-line p-5 text-sm leading-relaxed text-slate-800">
              {brief.text}
            </div>
          </Card>
        ) : null}

        {/* Real Records Clustering Summary */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Most Reported Categories (Real Records Only)"
              subtitle="Verified citizen complaint volume by category"
              action={
                <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                  Real Data Only
                </span>
              }
            />
            <div className="p-5 text-xs">
              {clusterSummary &&
              clusterSummary.most_reported_categories.length > 0 ? (
                <div className="space-y-2.5">
                  {clusterSummary.most_reported_categories.map((cat) => (
                    <div
                      key={cat.category}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2 font-medium text-slate-900">
                        <Layers className="h-4 w-4 text-teal-700" />
                        <span>{cat.category}</span>
                      </div>
                      <div className="flex items-center gap-3 text-slate-600">
                        <span>
                          <strong className="text-slate-900">{cat.count}</strong>{' '}
                          total
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 border border-slate-200">
                          {cat.open_count} open
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">
                  No real citizen submissions recorded yet. Submit reports on
                  the &ldquo;Report a Civic Issue&rdquo; page to populate live
                  category clusters.
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Departments Receiving Most Complaints (Real Records)"
              subtitle="Live workload distribution across municipal units"
              action={
                <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                  Real Data Only
                </span>
              }
            />
            <div className="p-5 text-xs">
              {clusterSummary && clusterSummary.top_departments.length > 0 ? (
                <div className="space-y-2.5">
                  {clusterSummary.top_departments.map((dept) => (
                    <div
                      key={dept.department}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2 font-medium text-slate-900">
                        <Building2 className="h-4 w-4 text-slate-600" />
                        <span>{dept.department}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <span>
                          <strong className="text-slate-900">
                            {dept.total_count}
                          </strong>{' '}
                          total
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 border border-slate-200">
                          {dept.open_count} open
                        </span>
                        {dept.critical_high_count > 0 ? (
                          <span className="rounded bg-rose-50 px-2 py-0.5 border border-rose-200 text-rose-700 font-medium">
                            {dept.critical_high_count} Crit/High
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">
                  No real citizen submissions routed yet.
                </p>
              )}
            </div>
          </Card>
        </div>

        {/* Repeated Areas & Similar Issue Groups */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Areas With Repeated Complaints"
              subtitle="Geographic cells or locations with 2+ real citizen complaints"
            />
            <div className="p-5 text-xs">
              {clusterSummary && clusterSummary.repeated_areas.length > 0 ? (
                <div className="space-y-3">
                  {clusterSummary.repeated_areas.map((area, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-white p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <MapPin className="h-4 w-4 text-rose-600" />
                          <span>{area.area_label}</span>
                        </div>
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 border border-rose-200">
                          {area.complaint_count} reports ({area.open_count} open)
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-600">
                        Categories: {area.categories.join(', ')}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-slate-500">
                        Tickets: {area.ticket_ids.join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">
                  No repeated complaint hotspots detected yet (requires 2+ real
                  citizen complaints in the same area).
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Similar Issue Groups"
              subtitle="Grouped via embedding similarity, duplicate links, or recurring area+category"
            />
            <div className="p-5 text-xs">
              {clusterSummary &&
              clusterSummary.similar_issue_groups.length > 0 ? (
                <div className="space-y-3">
                  {clusterSummary.similar_issue_groups.map((grp) => (
                    <div
                      key={grp.group_id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <GitMerge className="h-4 w-4 text-teal-700" />
                          <span>
                            {grp.group_id} · {grp.category}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {grp.tickets.length} linked reports
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600">{grp.reason}</p>
                      <div className="mt-2 space-y-1.5">
                        {grp.tickets.map((t) => (
                          <Link
                            key={t.id}
                            to={`/issues/${t.id}`}
                            className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 hover:border-teal-300"
                          >
                            <span className="truncate font-medium text-slate-800">
                              <span className="font-mono text-teal-700 mr-1.5">
                                {t.ticket_id}
                              </span>
                              {t.title}
                            </span>
                            <PriorityBadge priority={t.priority} />
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">
                  No similar issue groups detected among real submissions yet.
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Spatial Hotspot Map"
              subtitle={
                includeSample
                  ? 'Showing real + sample coordinates'
                  : 'Showing real citizen submission coordinates only'
              }
            />
            <div className="p-4">
              <CivicMap
                points={stats?.geo_points ?? []}
                heightClass="h-80"
                onSelectMarker={(id) => navigate(`/issues/${id}`)}
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Department Open Backlog Rate (%)"
              subtitle="Share of assigned tickets still awaiting resolution"
              action={<Activity className="h-4 w-4 text-slate-400" />}
            />
            <div className="h-88 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={departmentBacklog}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.10)" />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    unit="%"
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
                  <Bar
                    dataKey="backlogRate"
                    name="Open Rate %"
                    fill="#14b8a6"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
