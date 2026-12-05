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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-start gap-2.5">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isDelete
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {isDelete ? (
                <Trash2 className="h-4 w-4" />
              ) : (
                <Ban className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {isDelete
                  ? 'Delete Complaint Permanently'
                  : 'Reject Complaint with Reason'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-700">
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
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          {isDelete ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>
                This permanently removes the complaint, attached uploaded files,
                status history, and duplicate links from SQLite. Your reason is
                recorded in the system audit log.
              </span>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
              The complaint will remain visible in history marked as{' '}
              <strong>Rejected</strong>, and your specific reason will be visible
              to the citizen and stored in the audit trail.
            </div>
          )}

          <div>
            <p className="mb-1.5 font-semibold text-slate-700">
              Quick Reasons (Click to populate)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="moderation-reason"
              className="block font-semibold text-slate-700"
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
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          {error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-semibold text-white disabled:opacity-60 ${
                isDelete
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-amber-600 hover:bg-amber-700'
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
