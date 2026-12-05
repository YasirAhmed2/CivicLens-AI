import {
  ArrowLeft,
  Ban,
  Building2,
  Check,
  CopyCheck,
  Download,
  GitMerge,
  History,
  Languages,
  Link2,
  Loader2,
  MapPin,
  MapPinOff,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ComplaintModerationModal,
  type ModerationAction,
  type ModerationTarget,
} from '../components/admin/ComplaintModerationModal';
import { AppLayout } from '../components/layout/AppLayout';
import { CivicMap } from '../components/map/CivicMap';
import { AiAssessmentPanel } from '../components/report/AiAssessmentPanel';
import {
  AiStatusBadge,
  OriginBadge,
  PriorityBadge,
  StatusBadge,
} from '../components/ui/Badge';
import { Card, CardHeader } from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { civicApi, resolveMediaUrl } from '../services/api';
import {
  CIVIC_CATEGORIES,
  COMPLAINT_STATUSES,
  DEPARTMENTS,
  SEVERITY_LEVELS,
  type AuditLogRecord,
  type CivicCategory,
  type ComplaintEvidenceRecord,
  type ComplaintRecord,
  type ComplaintStatus,
  type Department,
  type DuplicateCandidate,
  type DuplicateLinkStatus,
  type IntelligentPriorityResult,
  type RoutingRecommendation,
  type SeverityLevel,
  type StatusHistoryRecord,
} from '../types/civic';
import { exportComplaintPdf } from '../utils/pdfExport';

const DUPLICATE_STATUS_LABELS: Record<
  DuplicateLinkStatus,
  { label: string; style: string }
> = {
  pending: {
    label: 'Pending Admin Review',
    style: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  confirmed_duplicate: {
    label: 'Confirmed Duplicate',
    style: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  linked_related: {
    label: 'Linked Related Issue',
    style: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  dismissed: {
    label: 'Kept Separate',
    style: 'border-slate-200 bg-slate-100 text-slate-600',
  },
};

export function IssueDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [moderationModal, setModerationModal] = useState<{
    open: boolean;
    action: ModerationAction;
    target: ModerationTarget | null;
  }>({ open: false, action: 'reject', target: null });

  const [complaint, setComplaint] = useState<ComplaintRecord | null>(null);
  const [evidence, setEvidence] = useState<ComplaintEvidenceRecord[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [routingRec, setRoutingRec] = useState<RoutingRecommendation | null>(
    null,
  );
  const [statusHistory, setStatusHistory] = useState<StatusHistoryRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [livePriorityEval, setLivePriorityEval] =
    useState<IntelligentPriorityResult | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dedicated status workflow form
  const [workflowStatus, setWorkflowStatus] =
    useState<ComplaintStatus>('Submitted');
  const [workflowAdminName, setWorkflowAdminName] = useState(
    'Municipal Administrator',
  );
  const [workflowReason, setWorkflowReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Operational edit fields
  const [citizenTitle, setCitizenTitle] = useState('');
  const [citizenDescription, setCitizenDescription] = useState('');
  const [citizenLocation, setCitizenLocation] = useState('');
  const [priority, setPriority] = useState<SeverityLevel>('Medium');
  const [department, setDepartment] = useState<Department>(
    'General Municipal Services',
  );
  const [category, setCategory] = useState<CivicCategory>('Other');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Intelligence action states
  const [reanalyzing, setReanalyzing] = useState(false);
  const [scanningDuplicates, setScanningDuplicates] = useState(false);
  const [evaluatingPriority, setEvaluatingPriority] = useState(false);
  const [routingBusy, setRoutingBusy] = useState(false);
  const [resolvingLinkId, setResolvingLinkId] = useState<number | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await civicApi.getComplaint(id);
      const c = res.complaint;
      setComplaint(c);
      setEvidence(res.evidence);
      setDuplicates(res.duplicate_candidates);
      setRoutingRec(res.routing_recommendation);
      setStatusHistory(res.status_history);
      setAuditLogs(res.audit_logs);
      setWorkflowStatus(c.status);
      setCitizenTitle(c.title);
      setCitizenDescription(c.description);
      setCitizenLocation(c.location);
      setPriority(c.priority);
      setDepartment(c.department);
      setCategory(c.category);
      setNotes(c.internal_notes);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load issue.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleStatusTransition = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    if (workflowStatus === 'Rejected' && workflowReason.trim().length < 3) {
      setError(
        'Please enter a clear rejection reason (at least 3 characters) before rejecting this complaint.',
      );
      return;
    }

    setUpdatingStatus(true);
    setError(null);
    setSaveMessage(null);
    try {
      const res = await civicApi.updateComplaintStatus(complaint.id, {
        status: workflowStatus,
        reason: workflowReason.trim() || undefined,
        changed_by: workflowAdminName.trim() || 'Municipal Administrator',
      });
      setComplaint(res.complaint);
      setStatusHistory(res.status_history);
      setAuditLogs(res.audit_logs);
      setWorkflowReason('');
      setSaveMessage(
        `Status updated to ${res.complaint.status} and logged in status history.`,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCitizenEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    setSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      const res = await civicApi.updateComplaint(complaint.id, {
        title: citizenTitle.trim(),
        description: citizenDescription.trim(),
        location: citizenLocation.trim(),
      });
      setComplaint(res.complaint);
      setSaveMessage('Your complaint details were updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update complaint.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveChanges = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    setSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      const res = await civicApi.updateComplaint(complaint.id, {
        priority,
        department,
        category,
        internal_notes: notes,
      });
      setComplaint(res.complaint);
      if (res.status_history) setStatusHistory(res.status_history);
      if (res.audit_logs) setAuditLogs(res.audit_logs);
      setSaveMessage('Human-confirmed operational updates saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleReanalyze = async () => {
    if (!complaint) return;
    setReanalyzing(true);
    setError(null);
    setSaveMessage(null);
    try {
      const res = await civicApi.reanalyzeComplaint(complaint.id);
      setComplaint(res.complaint);
      if (res.audit_logs) setAuditLogs(res.audit_logs);
      setSaveMessage('Gemini AI analysis refreshed (stored as advisory).');
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to run Gemini AI analysis.',
      );
    } finally {
      setReanalyzing(false);
    }
  };

  const handleScanDuplicates = async () => {
    if (!complaint) return;
    setScanningDuplicates(true);
    setError(null);
    try {
      const res = await civicApi.scanDuplicates({
        complaint_id: complaint.id,
        includeSample: true,
      });
      setDuplicates(res.matches);
      setSaveMessage(
        `Duplicate scan completed (${res.method === 'gemini_embedding' ? 'Gemini Embeddings' : 'Lexical Cosine Similarity'} · threshold ${Math.round(res.threshold * 100)}%).`,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Duplicate scan failed.',
      );
    } finally {
      setScanningDuplicates(false);
    }
  };

  const handleResolveDuplicate = async (
    linkId: number,
    decision: Exclude<DuplicateLinkStatus, 'pending'>,
  ) => {
    setResolvingLinkId(linkId);
    setError(null);
    try {
      const res = await civicApi.resolveDuplicateLink(linkId, {
        status: decision,
      });
      setDuplicates((prev) =>
        prev.map((d) => (d.id === linkId ? res.duplicate_link : d)),
      );
      await loadDetail();
      setSaveMessage('Duplicate decision recorded in audit log.');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to resolve duplicate link.',
      );
    } finally {
      setResolvingLinkId(null);
    }
  };

  const handleEvaluatePriority = async () => {
    if (!complaint) return;
    setEvaluatingPriority(true);
    setError(null);
    try {
      const res = await civicApi.evaluatePriority({
        complaint_id: complaint.id,
        persist: true,
      });
      setLivePriorityEval(res.priority_assessment);
      if (res.audit_logs) setAuditLogs(res.audit_logs);
      await loadDetail();
      setSaveMessage(
        `Priority intelligence evaluated: recommends ${res.priority_assessment.priority_level} (${res.priority_assessment.score}/100).`,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Priority evaluation failed.',
      );
    } finally {
      setEvaluatingPriority(false);
    }
  };

  const handleRoutingDecision = async (action: 'confirm' | 'override') => {
    if (!complaint) return;
    setRoutingBusy(true);
    setError(null);
    try {
      const res = await civicApi.routeComplaint({
        complaint_id: complaint.id,
        action,
        department,
      });
      setComplaint(res.complaint);
      setDepartment(res.complaint.department);
      setRoutingRec(res.recommendation);
      if (res.audit_logs) setAuditLogs(res.audit_logs);
      setSaveMessage(
        action === 'confirm'
          ? `Confirmed AI-recommended department: ${res.complaint.department}.`
          : `Administrator overrode department to: ${res.complaint.department}.`,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Routing update failed.');
    } finally {
      setRoutingBusy(false);
    }
  };

  const imageUrl = resolveMediaUrl(complaint?.image_url ?? null);
  const audioUrl = resolveMediaUrl(complaint?.audio_url ?? null);

  return (
    <AppLayout
      title={
        complaint ? `Ticket ${complaint.ticket_id}` : 'Complaint Details'
      }
      subtitle={complaint ? complaint.title : 'Inspecting complaint dossier'}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={isAdmin ? '/issues' : '/dashboard'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            {isAdmin ? 'Back to Issue Management' : 'Back to My Dashboard'}
          </Link>

          {complaint ? (
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={handleScanDuplicates}
                    disabled={scanningDuplicates}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {scanningDuplicates ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CopyCheck className="h-3.5 w-3.5 text-teal-600" />
                    )}
                    Scan Duplicates
                  </button>

                  <button
                    type="button"
                    onClick={handleEvaluatePriority}
                    disabled={evaluatingPriority}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {evaluatingPriority ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                    )}
                    Evaluate Priority
                  </button>

                  <button
                    type="button"
                    onClick={handleReanalyze}
                    disabled={reanalyzing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {reanalyzing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                    )}
                    {complaint.ai_analysis
                      ? 'Re-run Gemini Triage'
                      : 'Run Gemini Triage'}
                  </button>

                  {complaint.status !== 'Rejected' ? (
                    <button
                      type="button"
                      onClick={() =>
                        setModerationModal({
                          open: true,
                          action: 'reject',
                          target: {
                            id: complaint.id,
                            ticket_id: complaint.ticket_id,
                            title: complaint.title,
                            status: complaint.status,
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <Ban className="h-3.5 w-3.5" />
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
                          id: complaint.id,
                          ticket_id: complaint.ticket_id,
                          title: complaint.title,
                          status: complaint.status,
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </>
              ) : null}

              <button
                type="button"
                onClick={() => exportComplaintPdf(complaint)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export PDF Brief
              </button>
            </div>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {saveMessage ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
            {saveMessage}
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-64 rounded-xl border border-slate-200 bg-white" />
            <div className="h-48 rounded-xl border border-slate-200 bg-white" />
          </div>
        ) : complaint ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left 2 cols */}
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader
                  title="Verified Citizen Complaint Record"
                  subtitle={`Submitted ${new Date(complaint.created_at).toLocaleString()}${
                    complaint.resolved_at
                      ? ` · Resolved ${new Date(complaint.resolved_at).toLocaleString()}`
                      : ''
                  }`}
                  action={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OriginBadge isSample={complaint.is_sample} />
                      <AiStatusBadge status={complaint.ai_status} />
                      <PriorityBadge priority={complaint.priority} />
                      <StatusBadge status={complaint.status} />
                      {complaint.is_duplicate ? (
                        <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                          Confirmed Duplicate
                        </span>
                      ) : null}
                    </div>
                  }
                />
                <div className="space-y-4 p-5">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {complaint.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {complaint.description}
                    </p>
                  </div>

                  {complaint.status === 'Rejected' &&
                  complaint.rejection_reason ? (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                      <span className="font-semibold">
                        Administrator Rejection Reason:{' '}
                      </span>
                      {complaint.rejection_reason}
                    </div>
                  ) : null}

                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    {complaint.latitude !== null &&
                    complaint.longitude !== null ? (
                      <>
                        <MapPin className="h-4 w-4 shrink-0 text-teal-700" />
                        <span className="font-medium">
                          {complaint.location}
                        </span>
                        <span className="ml-auto font-mono text-[11px] text-slate-500">
                          {complaint.latitude.toFixed(5)},{' '}
                          {complaint.longitude.toFixed(5)}
                        </span>
                      </>
                    ) : (
                      <>
                        <MapPinOff className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="font-medium">
                          {complaint.location}
                        </span>
                        <span className="ml-auto rounded bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          GPS Location unavailable
                        </span>
                      </>
                    )}
                  </div>

                  {imageUrl ? (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-slate-700">
                        Uploaded Photograph Evidence
                      </p>
                      <img
                        src={imageUrl}
                        alt={complaint.title}
                        className="max-h-96 w-full rounded-lg border border-slate-200 object-contain bg-slate-100"
                      />
                    </div>
                  ) : null}

                  {audioUrl ? (
                    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-semibold text-slate-700">
                        Citizen Voice Recording
                      </p>
                      <audio controls src={audioUrl} className="w-full" />
                      {complaint.ai_analysis?.audio_extraction ? (
                        <div className="space-y-1 pt-1 text-xs text-slate-700">
                          <div className="flex items-center gap-1.5 font-semibold text-teal-800">
                            <Languages className="h-3.5 w-3.5" />
                            <span>
                              Extracted Audio (
                              {
                                complaint.ai_analysis.audio_extraction
                                  .original_language
                              }
                              )
                            </span>
                          </div>
                          <p>
                            {
                              complaint.ai_analysis.audio_extraction
                                .transcript_or_summary
                            }
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {evidence.length > 0 ? (
                    <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                      <p className="text-xs font-semibold text-slate-700">
                        Recorded Evidence Log ({evidence.length})
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                        {evidence.map((ev) => (
                          <li key={ev.id}>
                            <span className="font-semibold uppercase text-slate-700">
                              [{ev.evidence_type}]
                            </span>{' '}
                            {ev.original_name || ev.mime_type || 'Text submission'}
                            {ev.extracted_text
                              ? ` — ${ev.extracted_text.slice(0, 120)}`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {complaint.latitude !== null &&
                  complaint.longitude !== null ? (
                    <CivicMap
                      points={[
                        {
                          id: complaint.id,
                          ticket_id: complaint.ticket_id,
                          title: complaint.title,
                          category: complaint.category,
                          priority: complaint.priority,
                          status: complaint.status,
                          location: complaint.location,
                          latitude: complaint.latitude,
                          longitude: complaint.longitude,
                          is_sample: complaint.is_sample,
                        },
                      ]}
                      heightClass="h-56"
                    />
                  ) : null}
                </div>
              </Card>

              {complaint.ai_analysis ? (
                <AiAssessmentPanel analysis={complaint.ai_analysis} />
              ) : null}

              {/* Priority Explanation */}
              <Card>
                <CardHeader
                  title="Intelligent Priority Assessment (AI Advisory)"
                  subtitle="Transparent scoring across danger, accessibility, damage, urgency, visual confidence, and related reports"
                  action={
                    <PriorityBadge
                      priority={
                        livePriorityEval?.priority_level ?? complaint.priority
                      }
                    />
                  }
                />
                <div className="space-y-3 p-5 text-xs">
                  {livePriorityEval || complaint.priority_explanation ? (
                    <>
                      <p className="leading-relaxed text-slate-700">
                        {livePriorityEval?.explanation ??
                          complaint.priority_explanation}
                      </p>
                      {(
                        livePriorityEval?.supporting_evidence ??
                        complaint.priority_supporting_evidence
                      ).length > 0 ? (
                        <div>
                          <p className="font-semibold text-slate-800">
                            Supporting Evidence
                          </p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                            {(
                              livePriorityEval?.supporting_evidence ??
                              complaint.priority_supporting_evidence
                            ).map((ev, idx) => (
                              <li key={idx}>{ev}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {livePriorityEval?.recommended_next_action ||
                      complaint.recommended_action ? (
                        <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-teal-900">
                          <span className="font-semibold">
                            Suggested Corrective Action:{' '}
                          </span>
                          {livePriorityEval?.recommended_next_action ??
                            complaint.recommended_action}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <p className="text-slate-500">
                      Click &ldquo;Evaluate Priority&rdquo; above to compute the
                      transparent priority breakdown for this ticket.
                    </p>
                  )}
                </div>
              </Card>

              {/* Potential Duplicates (Admin Only) */}
              {isAdmin ? (
                <Card>
                  <CardHeader
                    title="Potential Duplicate & Related Complaints"
                    subtitle="AI similarity matches require administrator confirmation — never auto-merged"
                  />
                  <div className="divide-y divide-slate-100">
                    {duplicates.length === 0 ? (
                      <div className="p-5 text-xs text-slate-500">
                        No duplicate candidates above the configured similarity
                        threshold.
                      </div>
                    ) : (
                      duplicates.map((dup) => {
                        const badge = DUPLICATE_STATUS_LABELS[dup.status];
                        const busy = resolvingLinkId === dup.id;
                        return (
                          <div key={dup.id} className="space-y-2.5 p-4 text-xs">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Link
                                    to={`/issues/${dup.target_complaint_id}`}
                                    className="font-mono font-semibold text-teal-700 hover:underline"
                                  >
                                    {dup.target_ticket_id}
                                  </Link>
                                  <OriginBadge isSample={dup.target_is_sample} />
                                  <span
                                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.style}`}
                                  >
                                    {badge.label}
                                  </span>
                                </div>
                                <p className="text-sm font-medium text-slate-900">
                                  {dup.target_title}
                                </p>
                                <p className="text-slate-500">
                                  {dup.target_category} · {dup.target_location} ·{' '}
                                  {dup.target_status}
                                </p>
                              </div>

                              <div className="text-right">
                                <div className="text-sm font-bold text-slate-900">
                                  {Math.round(dup.similarity_score * 100)}% match
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Text: {Math.round(dup.text_similarity * 100)}%
                                  {dup.geo_distance_km !== null
                                    ? ` · ${dup.geo_distance_km} km`
                                    : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleResolveDuplicate(
                                    dup.id,
                                    'confirmed_duplicate',
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <GitMerge className="h-3.5 w-3.5" />
                                Confirm Duplicate
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleResolveDuplicate(
                                    dup.id,
                                    'linked_related',
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 font-medium text-sky-700 hover:bg-sky-100 disabled:opacity-50"
                              >
                                <Link2 className="h-3.5 w-3.5" />
                                Link Related Issue
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleResolveDuplicate(dup.id, 'dismissed')
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                              >
                                <Unlink className="h-3.5 w-3.5" />
                                Keep Separate
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </Card>
              ) : null}

              {/* Status History & (Admin) Audit Trail */}
              <Card>
                <CardHeader
                  title={
                    isAdmin
                      ? 'Status History & Audit Log'
                      : 'Complaint Status History'
                  }
                  subtitle="Every status change recorded with timestamp"
                />
                <div
                  className={`grid gap-4 p-5 text-xs ${
                    isAdmin ? 'md:grid-cols-2' : ''
                  }`}
                >
                  <div>
                    <p className="mb-2 font-semibold text-slate-800">
                      Status History
                    </p>
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {statusHistory.length === 0 ? (
                        <p className="text-slate-500">
                          No status changes recorded yet.
                        </p>
                      ) : (
                        statusHistory.map((h) => (
                          <div
                            key={h.id}
                            className="rounded-lg border border-slate-200 bg-white p-2.5"
                          >
                            <div className="font-semibold text-slate-900">
                              {h.from_status
                                ? `${h.from_status} → ${h.to_status}`
                                : `Created (${h.to_status})`}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              By <strong>{h.changed_by}</strong> ·{' '}
                              {new Date(h.created_at).toLocaleString()}
                            </div>
                            {h.note ? (
                              <p className="mt-1 text-slate-600">{h.note}</p>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {isAdmin ? (
                    <div>
                      <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800">
                        <History className="h-3.5 w-3.5 text-teal-700" />
                        <span>Decision Audit Trail</span>
                      </div>
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {auditLogs.length === 0 ? (
                          <p className="text-slate-500">
                            No audit entries yet.
                          </p>
                        ) : (
                          auditLogs.map((log) => (
                            <div
                              key={log.id}
                              className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                    log.actor_type === 'ai'
                                      ? 'bg-teal-100 text-teal-800'
                                      : log.actor_type === 'admin'
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-sky-100 text-sky-800'
                                  }`}
                                >
                                  {log.actor_type}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {new Date(log.created_at).toLocaleString()}
                                </span>
                              </div>
                              <p className="mt-1 text-slate-700">
                                {log.summary}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              </Card>
            </div>

            {/* Right col: Admin controls vs Citizen edit/status view */}
            <div className="space-y-6">
              {isAdmin ? (
                <>
              {/* Complaint Status Workflow */}
              <Card>
                <CardHeader
                  title="Complaint Status Workflow"
                  subtitle="Submitted → Under Review → Assigned → In Progress → Resolved (or Rejected)"
                  action={<StatusBadge status={complaint.status} />}
                />
                <form
                  onSubmit={handleStatusTransition}
                  className="space-y-3.5 p-5 text-xs"
                >
                  <div>
                    <label
                      htmlFor="workflow-status"
                      className="block font-semibold text-slate-700"
                    >
                      New Workflow Status
                    </label>
                    <select
                      id="workflow-status"
                      value={workflowStatus}
                      onChange={(e) =>
                        setWorkflowStatus(e.target.value as ComplaintStatus)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {COMPLAINT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="workflow-admin"
                      className="block font-semibold text-slate-700"
                    >
                      Responsible Administrator
                    </label>
                    <input
                      id="workflow-admin"
                      type="text"
                      value={workflowAdminName}
                      onChange={(e) => setWorkflowAdminName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="workflow-reason"
                      className="block font-semibold text-slate-700"
                    >
                      {workflowStatus === 'Rejected'
                        ? 'Rejection Reason (Required) *'
                        : 'Transition Note (Optional)'}
                    </label>
                    <textarea
                      id="workflow-reason"
                      rows={2}
                      value={workflowReason}
                      onChange={(e) => setWorkflowReason(e.target.value)}
                      placeholder={
                        workflowStatus === 'Rejected'
                          ? 'State why this complaint is rejected (e.g., out of jurisdiction, duplicate spam)...'
                          : 'Dispatch detail or inspection update...'
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                  >
                    {updatingStatus ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Update Workflow Status
                  </button>
                </form>
              </Card>

              {/* Department Routing */}
              <Card>
                <CardHeader
                  title="Department Routing Recommendation"
                  subtitle="Configurable category routing vs human decision"
                />
                <div className="space-y-3 p-5 text-xs">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-600">
                        AI / Rule Recommendation
                      </span>
                      <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 uppercase">
                        Advisory
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Building2 className="h-4 w-4 text-teal-700" />
                      <span>
                        {complaint.ai_recommended_department ??
                          routingRec?.recommended_department ??
                          complaint.department}
                      </span>
                    </div>
                    {routingRec ? (
                      <p className="mt-1 text-slate-600">
                        {routingRec.rationale}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-600">
                        Active Assigned Department
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 uppercase">
                        {complaint.ai_decision_status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {complaint.department}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={routingBusy}
                    onClick={() => handleRoutingDecision('confirm')}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Confirm AI Department Routing
                  </button>
                </div>
              </Card>

              {/* Triage & Admin Notes */}
              <Card>
                <CardHeader
                  title="Triage Overrides & Administrator Notes"
                  subtitle="Human-confirmed priority, department, and field notes"
                />
                <form onSubmit={handleSaveChanges} className="space-y-4 p-5">
                  <div>
                    <label
                      htmlFor="edit-priority"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Human-Confirmed Priority
                    </label>
                    <select
                      id="edit-priority"
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as SeverityLevel)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {SEVERITY_LEVELS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-category"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Category
                    </label>
                    <select
                      id="edit-category"
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as CivicCategory)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {CIVIC_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-dept"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Assigned Department (Override)
                    </label>
                    <select
                      id="edit-dept"
                      value={department}
                      onChange={(e) =>
                        setDepartment(e.target.value as Department)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-notes"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Administrator Notes
                    </label>
                    <textarea
                      id="edit-notes"
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Dispatch crew ID, inspection notes, resolution evidence..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Save Confirmed Decisions
                  </button>
                </form>
              </Card>
                </>
              ) : (
                <>
                  <Card>
                    <CardHeader
                      title="Complaint Status & Department"
                      subtitle="Managed by authorized municipal administrators"
                      action={<StatusBadge status={complaint.status} />}
                    />
                    <div className="space-y-3 p-5 text-xs">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <span className="font-semibold text-slate-600">
                          Assigned Department
                        </span>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {complaint.department}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <span className="font-semibold text-slate-600">
                          Category &amp; Priority
                        </span>
                        <p className="mt-1 text-slate-800">
                          {complaint.category} · {complaint.priority}
                        </p>
                      </div>
                    </div>
                  </Card>

                  <Card>
                    <CardHeader
                      title="Edit My Complaint Details"
                      subtitle={
                        complaint.status === 'Submitted' ||
                        complaint.status === 'Under Review'
                          ? 'You can update title, description, or location before assignment'
                          : `Editing locked while status is "${complaint.status}"`
                      }
                    />
                    <form onSubmit={handleCitizenEdit} className="space-y-3.5 p-5 text-xs">
                      <div>
                        <label
                          htmlFor="citizen-title"
                          className="block font-semibold text-slate-700"
                        >
                          Title
                        </label>
                        <input
                          id="citizen-title"
                          type="text"
                          value={citizenTitle}
                          disabled={
                            complaint.status !== 'Submitted' &&
                            complaint.status !== 'Under Review'
                          }
                          onChange={(e) => setCitizenTitle(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="citizen-location"
                          className="block font-semibold text-slate-700"
                        >
                          Location
                        </label>
                        <input
                          id="citizen-location"
                          type="text"
                          value={citizenLocation}
                          disabled={
                            complaint.status !== 'Submitted' &&
                            complaint.status !== 'Under Review'
                          }
                          onChange={(e) => setCitizenLocation(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="citizen-description"
                          className="block font-semibold text-slate-700"
                        >
                          Description
                        </label>
                        <textarea
                          id="citizen-description"
                          rows={4}
                          value={citizenDescription}
                          disabled={
                            complaint.status !== 'Submitted' &&
                            complaint.status !== 'Under Review'
                          }
                          onChange={(e) => setCitizenDescription(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>

                      {complaint.status === 'Submitted' ||
                      complaint.status === 'Under Review' ? (
                        <button
                          type="submit"
                          disabled={saving}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#145C46] px-4 py-2 text-xs font-semibold text-white hover:bg-[#104A38] disabled:opacity-60"
                        >
                          {saving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          Save My Updates
                        </button>
                      ) : null}
                    </form>
                  </Card>
                </>
              )}
            </div>
          </div>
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
        onSuccess={(action, _target, reason) => {
          if (action === 'delete') {
            navigate('/issues');
            return;
          }
          setSaveMessage(`Complaint rejected (Reason: ${reason}).`);
          void loadDetail();
        }}
      />
    </AppLayout>
  );
}
