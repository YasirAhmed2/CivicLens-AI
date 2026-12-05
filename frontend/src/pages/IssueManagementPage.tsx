import {
  ArrowUpDown,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  MapPinOff,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ComplaintModerationModal,
  type ModerationAction,
  type ModerationTarget,
} from '../components/admin/ComplaintModerationModal';
import { AppLayout } from '../components/layout/AppLayout';
import { OriginBadge, PriorityBadge, StatusBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { civicApi } from '../services/api';
import {
  CIVIC_CATEGORIES,
  COMPLAINT_STATUSES,
  DEPARTMENTS,
  SEVERITY_LEVELS,
  type ComplaintRecord,
  type PaginationMeta,
} from '../types/civic';

type SortField =
  | 'created_at'
  | 'ticket_id'
  | 'title'
  | 'category'
  | 'priority'
  | 'department'
  | 'status';

function SortHeader({
  field,
  label,
  activeField,
  onToggle,
}: {
  field: SortField;
  label: string;
  activeField: SortField;
  onToggle: (field: SortField) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onToggle(field)}
      className="inline-flex items-center gap-1 font-semibold uppercase hover:text-slate-800"
    >
      <span>{label}</span>
      <ArrowUpDown
        className={`h-3 w-3 ${
          activeField === field ? 'text-teal-700' : 'text-slate-400'
        }`}
      />
    </button>
  );
}

export function IssueManagementPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moderationNotice, setModerationNotice] = useState<string | null>(null);
  const [moderationModal, setModerationModal] = useState<{
    open: boolean;
    action: ModerationAction;
    target: ModerationTarget | null;
  }>({ open: false, action: 'reject', target: null });

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [priority, setPriority] = useState('All');
  const [status, setStatus] = useState('All');
  const [department, setDepartment] = useState('All');
  const [origin, setOrigin] = useState<'all' | 'real' | 'sample'>('all');
  const [sortBy, setSortBy] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setPage(1);
  }, [search, category, priority, status, department, origin, pageSize]);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await civicApi.listComplaints({
        search,
        category,
        priority,
        status,
        department,
        origin,
        sortBy,
        sortOrder,
        page,
        pageSize,
      });
      setComplaints(res.complaints);
      setPagination(res.pagination);
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load issues.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    search,
    category,
    priority,
    status,
    department,
    origin,
    sortBy,
    sortOrder,
    page,
    pageSize,
  ]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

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
    void loadComplaints();
  };

  const toggleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'created_at' ? 'desc' : 'asc');
    }
  };

  const exportCsv = () => {
    const headers = [
      'Ticket ID',
      'Origin',
      'Issue Title',
      'Category',
      'Location',
      'Coordinates Available',
      'Priority',
      'Department',
      'Status',
      'Submission Date',
    ];
    const rows = complaints.map((c) => [
      c.ticket_id,
      c.is_sample ? 'Sample Data' : 'Citizen Report',
      `"${c.title.replace(/"/g, '""')}"`,
      c.category,
      `"${c.location.replace(/"/g, '""')}"`,
      c.latitude !== null && c.longitude !== null
        ? `${c.latitude}, ${c.longitude}`
        : 'Location unavailable',
      c.priority,
      c.department,
      c.status,
      c.created_at.slice(0, 10),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civiclens-issues-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout
      title="Issue Management"
      subtitle="Search, filter, sort, and inspect civic complaints across municipal departments"
    >
      <div className="space-y-5">
        {/* Filters */}
        <Card className="p-4">
          <div className="grid gap-3 md:grid-cols-6">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket ID, title, or location..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {CIVIC_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Filter by priority"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="All">All Priorities</option>
              {SEVERITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={origin}
              onChange={(e) =>
                setOrigin(e.target.value as 'all' | 'real' | 'sample')
              }
              aria-label="Filter by data origin"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="all">All Records (Real + Sample)</option>
              <option value="real">Citizen Reports Only</option>
              <option value="sample">Sample Data Only</option>
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="dept-filter"
                  className="text-xs font-medium text-slate-600"
                >
                  Department:
                </label>
                <select
                  id="dept-filter"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  <option value="All">All Departments</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <span className="text-xs text-slate-500">
                {pagination.total} matching record(s)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500">
                Rows:
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="ml-1.5 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </label>

              <button
                type="button"
                onClick={exportCsv}
                disabled={complaints.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>
        </Card>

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

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {/* 9-column Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] tracking-wide text-slate-500">
                  <th className="px-4 py-3">
                    <SortHeader field="ticket_id" label="Ticket ID" activeField={sortBy} onToggle={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader field="title" label="Issue Title" activeField={sortBy} onToggle={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader field="category" label="Category" activeField={sortBy} onToggle={toggleSort} />
                  </th>
                  <th className="px-4 py-3 font-semibold uppercase">Location</th>
                  <th className="px-4 py-3">
                    <SortHeader field="priority" label="Priority" activeField={sortBy} onToggle={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader field="department" label="Department" activeField={sortBy} onToggle={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader field="status" label="Status" activeField={sortBy} onToggle={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader field="created_at" label="Submission Date" activeField={sortBy} onToggle={toggleSort} />
                  </th>
                  <th className="px-4 py-3 font-semibold uppercase text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td colSpan={9} className="px-4 py-3.5">
                        <div className="h-4 w-full rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : complaints.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      No civic complaints match your active filters.
                    </td>
                  </tr>
                ) : (
                  complaints.map((item) => {
                    const hasCoords =
                      item.latitude !== null && item.longitude !== null;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => navigate(`/issues/${item.id}`)}
                        className="cursor-pointer transition-colors hover:bg-teal-50/40"
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-slate-700 whitespace-nowrap">
                          {item.ticket_id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-slate-900">
                              {item.title}
                            </span>
                            <OriginBadge isSample={item.is_sample} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="px-4 py-3 text-slate-600 max-w-[210px]">
                          <div className="truncate">{item.location}</div>
                          {!hasCoords ? (
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                              <MapPinOff className="h-3 w-3" />
                              Location unavailable
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <PriorityBadge priority={item.priority} />
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {item.department}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {new Date(item.created_at).toLocaleDateString()}
                        </td>
                        <td
                          className="px-4 py-3 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              to={`/issues/${item.id}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                            {item.status !== 'Rejected' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setModerationModal({
                                    open: true,
                                    action: 'reject',
                                    target: {
                                      id: item.id,
                                      ticket_id: item.ticket_id,
                                      title: item.title,
                                      status: item.status,
                                    },
                                  })
                                }
                                title="Reject complaint with reason"
                                className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                <Ban className="h-3 w-3" />
                                Reject
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                setModerationModal({
                                  open: true,
                                  action: 'delete',
                                  target: {
                                    id: item.id,
                                    ticket_id: item.ticket_id,
                                    title: item.title,
                                    status: item.status,
                                  },
                                })
                              }
                              title="Delete complaint permanently with reason"
                              className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Page <strong>{pagination.page}</strong> of{' '}
              <strong>{pagination.totalPages}</strong> ({pagination.total}{' '}
              total records)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </Card>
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
