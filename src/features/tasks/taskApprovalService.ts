import type { SupabaseClient } from '@supabase/supabase-js'
import { isValidUuid } from '@/features/projects/projectTaskService'

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected'

export interface TaskApprovalRecord {
  id: string
  workspaceId: string
  taskId: string
  requestedBy: string
  reviewerId: string
  status: ApprovalStatus
  decisionComment: string | null
  requestedAt: string
  decidedAt: string | null
}

function mapApprovalRow(row: Record<string, unknown>): TaskApprovalRecord {
  return {
    id: row.id as string,
    workspaceId: row.workspace_id as string,
    taskId: row.task_id as string,
    requestedBy: row.requested_by as string,
    reviewerId: row.reviewer_id as string,
    status: row.status as ApprovalStatus,
    decisionComment: (row.decision_comment as string | null) ?? null,
    requestedAt: row.requested_at as string,
    decidedAt: (row.decided_at as string | null) ?? null,
  }
}

export async function fetchWorkspaceApprovals(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ data: TaskApprovalRecord[]; error: string | null }> {
  if (!isValidUuid(workspaceId)) {
    return { data: [], error: 'Valid workspace ID is required.' }
  }

  const { data, error } = await client
    .from('task_approvals')
    .select('id, workspace_id, task_id, requested_by, reviewer_id, status, decision_comment, requested_at, decided_at')
    .eq('workspace_id', workspaceId)
    .order('requested_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((row) => mapApprovalRow(row as Record<string, unknown>)),
    error: null,
  }
}

export async function fetchPendingApprovalsForReviewer(
  client: SupabaseClient,
  workspaceId: string,
  reviewerId: string
): Promise<{ data: TaskApprovalRecord[]; error: string | null }> {
  if (!isValidUuid(workspaceId) || !isValidUuid(reviewerId)) {
    return { data: [], error: 'Valid workspace ID and reviewer ID are required.' }
  }

  const { data, error } = await client
    .from('task_approvals')
    .select('id, workspace_id, task_id, requested_by, reviewer_id, status, decision_comment, requested_at, decided_at')
    .eq('workspace_id', workspaceId)
    .eq('reviewer_id', reviewerId)
    .eq('status', 'Pending')
    .order('requested_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((row) => mapApprovalRow(row as Record<string, unknown>)),
    error: null,
  }
}

export async function requestTaskApproval(
  client: SupabaseClient,
  input: {
    workspaceId: string
    taskId: string
    requestedBy: string
    reviewerId: string
  }
): Promise<{ data: TaskApprovalRecord | null; error: string | null }> {
  if (
    !isValidUuid(input.workspaceId) ||
    !isValidUuid(input.taskId) ||
    !isValidUuid(input.requestedBy) ||
    !isValidUuid(input.reviewerId)
  ) {
    return { data: null, error: 'Valid workspace, task, requester, and reviewer IDs are required.' }
  }

  if (input.requestedBy === input.reviewerId) {
    return { data: null, error: 'You cannot assign yourself as the approver.' }
  }

  const { data, error } = await client.rpc('request_task_approval', {
    p_workspace_id: input.workspaceId,
    p_task_id: input.taskId,
    p_reviewer_id: input.reviewerId,
  })

  if (error || !data) {
    return { data: null, error: error?.message ?? 'Failed to request approval.' }
  }

  return { data: mapApprovalRow(data as Record<string, unknown>), error: null }
}

export async function decideTaskApproval(
  client: SupabaseClient,
  input: {
    approvalId: string
    status: 'Approved' | 'Rejected'
    comment?: string
  }
): Promise<{ data: TaskApprovalRecord | null; error: string | null }> {
  if (!isValidUuid(input.approvalId)) {
    return { data: null, error: 'Valid approval ID is required.' }
  }

  const { data, error } = await client.rpc('decide_task_approval', {
    p_approval_id: input.approvalId,
    p_status: input.status,
    p_comment: input.comment?.trim() || null,
  })

  if (error || !data) {
    return { data: null, error: error?.message ?? 'Failed to record approval decision.' }
  }

  return { data: mapApprovalRow(data as Record<string, unknown>), error: null }
}
