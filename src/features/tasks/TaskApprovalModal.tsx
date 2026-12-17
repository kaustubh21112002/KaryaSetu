import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2, Clock, X, XCircle } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { WorkspaceMemberRecord } from '@/features/workspaces/WorkspaceContext'
import type { WorkspaceRole } from '@/features/workspaces/workspacePermissions'
import {
  decideTaskApproval,
  requestTaskApproval,
  type TaskApprovalRecord,
} from '@/features/tasks/taskApprovalService'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'

interface TaskApprovalModalProps {
  workspaceId: string
  taskId: string
  taskTitle: string
  currentUserId: string
  currentUserRole: WorkspaceRole | null
  members: WorkspaceMemberRecord[]
  approvals: TaskApprovalRecord[]
  onClose: () => void
  onUpdated: () => Promise<void> | void
}

function getMemberLabel(members: WorkspaceMemberRecord[], userId: string): string {
  const found = members.find((m) => m.userId === userId)
  return found ? `${found.fullName}${found.email ? ` (${found.email})` : ''}` : userId.slice(0, 8)
}

export function TaskApprovalModal({
  workspaceId,
  taskId,
  taskTitle,
  currentUserId,
  currentUserRole,
  members,
  approvals,
  onClose,
  onUpdated,
}: TaskApprovalModalProps) {
  const eligibleReviewers = members.filter(
    (m) => m.userId !== currentUserId && m.role !== 'guest'
  )

  const [reviewerId, setReviewerId] = useState(eligibleReviewers[0]?.userId ?? '')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, submitting])

  const canRequest = currentUserRole !== 'guest'
  const pendingForMe = approvals.find(
    (a) => a.status === 'Pending' && a.reviewerId === currentUserId
  )

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !reviewerId) return
    setError(null)
    setSubmitting(true)
    const { error: reqErr } = await requestTaskApproval(supabase, {
      workspaceId,
      taskId,
      requestedBy: currentUserId,
      reviewerId,
    })
    setSubmitting(false)
    if (reqErr) {
      setError(reqErr)
      return
    }
    await onUpdated()
  }

  const handleDecision = async (approvalId: string, status: 'Approved' | 'Rejected') => {
    if (!supabase) return
    setError(null)
    setSubmitting(true)
    const { error: decErr } = await decideTaskApproval(supabase, {
      approvalId,
      status,
      comment,
    })
    setSubmitting(false)
    if (decErr) {
      setError(decErr)
      return
    }
    setComment('')
    await onUpdated()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-approval-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 id="task-approval-title" className="text-base font-semibold text-slate-900">
              Task Approval
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{taskTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close approval modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Pending decision for assigned reviewer */}
        {pendingForMe && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
            <p className="text-xs font-semibold text-amber-900">
              Your review is requested by {getMemberLabel(members, pendingForMe.requestedBy)}
            </p>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Optional decision comment..."
              rows={2}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-500 focus:outline-none"
            />
            <div className="mt-2.5 flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={() => handleDecision(pendingForMe.id, 'Approved')}
              >
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Approve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={submitting}
                onClick={() => handleDecision(pendingForMe.id, 'Rejected')}
              >
                <XCircle className="mr-1.5 h-3.5 w-3.5" />
                Reject
              </Button>
            </div>
          </div>
        )}

        {/* Request new approval */}
        {canRequest && (
          <form onSubmit={handleRequest} className="mt-4 space-y-2.5 border-b border-slate-100 pb-4">
            <label htmlFor="approval-reviewer-select" className="block text-xs font-medium text-slate-700">
              Request approval from
            </label>
            {eligibleReviewers.length === 0 ? (
              <p className="text-xs text-slate-500">
                No other eligible workspace members (Owner, Admin, or Member) available to review.
              </p>
            ) : (
              <div className="flex items-center gap-2">
                <select
                  id="approval-reviewer-select"
                  value={reviewerId}
                  onChange={(e) => setReviewerId(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-500 focus:outline-none"
                >
                  {eligibleReviewers.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.fullName} ({m.role})
                    </option>
                  ))}
                </select>
                <Button type="submit" size="sm" disabled={submitting || !reviewerId}>
                  Request approval
                </Button>
              </div>
            )}
          </form>
        )}

        {/* Approval history */}
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Approval history
          </h3>
          {approvals.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">No approval requests yet.</p>
          ) : (
            <ul className="mt-2 max-h-52 space-y-2 overflow-y-auto">
              {approvals.map((a) => (
                <li key={a.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      Reviewer: {getMemberLabel(members, a.reviewerId)}
                    </span>
                    <Badge
                      variant={
                        a.status === 'Approved'
                          ? 'blue'
                          : a.status === 'Rejected'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {a.status === 'Pending' && <Clock className="mr-1 h-3 w-3" />}
                      {a.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Requested by {getMemberLabel(members, a.requestedBy)} ·{' '}
                    {new Date(a.requestedAt).toLocaleDateString()}
                    {a.decidedAt ? ` · Decided ${new Date(a.decidedAt).toLocaleDateString()}` : ''}
                  </p>
                  {a.decisionComment && (
                    <p className="mt-1 rounded bg-white px-2 py-1 text-slate-700">
                      &ldquo;{a.decisionComment}&rdquo;
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
