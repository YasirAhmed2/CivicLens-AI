import { AlertTriangle, Ban, Loader2, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { civicApi } from '../../services/api';
import type { ComplaintStatus } from '../../types/civic';

export interface ModerationTarget {
  id: number;
  ticket_id: string;
  title: string;
  status?: ComplaintStatus;
}

export type ModerationAction = 'reject' | 'delete';

interface ComplaintModerationModalProps {
  open: boolean;
  action: ModerationAction;
  target: ModerationTarget | null;
  adminName?: string;
  onClose: () => void;
  onSuccess: (action: ModerationAction, target: ModerationTarget, reason: string) => void;
}

const REJECT_PRESETS = [
  'Irrelevant / non-civic photo uploaded',
  'Duplicate of an existing complaint',
  'Insufficient location or evidence details',
  'Outside municipal jurisdiction',
];

const DELETE_PRESETS = [
  'Spam or automated test submission',
  'Irrelevant / inappropriate upload',
  'Duplicate invalid entry',
  'Submitted in error per citizen request',
];

export function ComplaintModerationModal({
  open,
  action,
  target,
  adminName,
  onClose,
  onSuccess,
}: ComplaintModerationModalProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
      setSubmitting(false);
    }
  }, [open, action, target?.id]);

  if (!open || !target) return null;

  const isDelete = action === 'delete';
  const presets = isDelete ? DELETE_PRESETS : REJECT_PRESETS;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError(
        `Please provide a specific ${isDelete ? 'deletion' : 'rejection'} reason (at least 3 characters).`,
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (isDelete) {
        await civicApi.deleteComplaint(target.id, trimmed);
      } else {
        await civicApi.updateComplaintStatus(target.id, {
          status: 'Rejected',
          reason: trimmed,
          changed_by: adminName || 'Municipal Administrator',
        });
      }
      onSuccess(action, target, trimmed);
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : `Failed to ${isDelete ? 'delete' : 'reject'} complaint.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/15 border-t-white/30 bg-[#0b1220]/90 text-slate-100 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_25px_70px_-15px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-start gap-2.5">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                isDelete
                  ? 'border-rose-400/30 bg-rose-500/15 text-rose-300'
                  : 'border-amber-400/30 bg-amber-500/15 text-amber-300'
              }`}
            >
              {isDelete ? (
                <Trash2 className="h-4 w-4" />
              ) : (
                <Ban className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                {isDelete
                  ? 'Delete Complaint Permanently'
                  : 'Reject Complaint with Reason'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                <span className="font-mono font-semibold text-teal-300">
                  {target.ticket_id}
                </span>{' '}
                · {target.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          {isDelete ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 p-3 text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>
                This permanently removes the complaint, attached uploaded files,
                status history, and duplicate links from SQLite. Your reason is
                recorded in the system audit log.
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/15 p-3 text-amber-200">
              The complaint will remain visible in history marked as{' '}
              <strong className="text-amber-100">Rejected</strong>, and your specific reason will be visible
              to the citizen and stored in the audit trail.
            </div>
          )}

          <div>
            <p className="mb-1.5 font-semibold text-slate-300">
              Quick Reasons (Click to populate)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="btn-glass-secondary rounded-md px-2.5 py-1 text-[11px] font-medium text-slate-200"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="moderation-reason"
              className="block font-semibold text-slate-200"
            >
              {isDelete ? 'Deletion Reason (Required) *' : 'Rejection Reason (Required) *'}
            </label>
            <textarea
              id="moderation-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isDelete
                  ? 'Specify why this complaint record is being deleted...'
                  : 'Specify why this complaint is being rejected...'
              }
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-teal-400/60 focus:outline-none"
            />
          </div>

          {error ? (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-rose-200">
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="btn-glass-secondary rounded-lg px-3.5 py-2 font-semibold text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 ${
                isDelete
                  ? 'border-rose-400/40 border-t-rose-200/50 bg-rose-600/90 hover:bg-rose-500 hover:shadow-[0_0_24px_rgba(244,63,94,0.45)]'
                  : 'border-amber-400/40 border-t-amber-200/50 bg-amber-600/90 hover:bg-amber-500 hover:shadow-[0_0_24px_rgba(245,158,11,0.4)]'
              }`}
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isDelete ? (
                <Trash2 className="h-3.5 w-3.5" />
              ) : (
                <Ban className="h-3.5 w-3.5" />
              )}
              {isDelete ? 'Confirm Permanent Delete' : 'Confirm Reject Complaint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
