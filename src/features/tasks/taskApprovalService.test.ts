import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  decideTaskApproval,
  fetchPendingApprovalsForReviewer,
  fetchWorkspaceApprovals,
  requestTaskApproval,
} from './taskApprovalService'

const WS_A = '11111111-1111-4111-8111-111111111111'
const TASK_1 = '22222222-2222-4222-8222-222222222222'
const USER_1 = '33333333-3333-4333-8333-333333333333'
const USER_2 = '44444444-4444-4444-8444-444444444444'
const APPROVAL_1 = '55555555-5555-4555-8555-555555555555'

describe('taskApprovalService (RPC-backed)', () => {
  it('prevents self-approval before calling RPC', async () => {
    const client = { rpc: vi.fn() } as unknown as SupabaseClient
    const res = await requestTaskApproval(client, {
      workspaceId: WS_A,
      taskId: TASK_1,
      requestedBy: USER_1,
      reviewerId: USER_1,
    })
    expect(res.data).toBeNull()
    expect(res.error).toContain('yourself')
    expect(client.rpc).not.toHaveBeenCalled()
  })

  it('rejects invalid workspace UUIDs on fetchWorkspaceApprovals', async () => {
    const client = { from: vi.fn() } as unknown as SupabaseClient
    const res = await fetchWorkspaceApprovals(client, 'bad-ws')
    expect(res.data).toEqual([])
    expect(res.error).toContain('Valid workspace ID')
  })

  it('calls request_task_approval RPC and maps returned record', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        id: APPROVAL_1,
        workspace_id: WS_A,
        task_id: TASK_1,
        requested_by: USER_1,
        reviewer_id: USER_2,
        status: 'Pending',
        decision_comment: null,
        requested_at: '2026-12-11T00:00:00Z',
        decided_at: null,
      },
      error: null,
    })
    const client = { rpc } as unknown as SupabaseClient

    const res = await requestTaskApproval(client, {
      workspaceId: WS_A,
      taskId: TASK_1,
      requestedBy: USER_1,
      reviewerId: USER_2,
    })

    expect(res.error).toBeNull()
    expect(res.data?.status).toBe('Pending')
    expect(rpc).toHaveBeenCalledWith('request_task_approval', {
      p_workspace_id: WS_A,
      p_task_id: TASK_1,
      p_reviewer_id: USER_2,
    })
  })

  it('propagates RPC error when decision fails or approval is already decided', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Approval has already been decided' },
    })
    const client = { rpc } as unknown as SupabaseClient

    const res = await decideTaskApproval(client, {
      approvalId: APPROVAL_1,
      status: 'Approved',
      comment: 'Looks good',
    })

    expect(res.data).toBeNull()
    expect(res.error).toBe('Approval has already been decided')
  })

  it('fetches pending approvals filtered by workspaceId, reviewerId, and Pending status', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: APPROVAL_1,
          workspace_id: WS_A,
          task_id: TASK_1,
          requested_by: USER_1,
          reviewer_id: USER_2,
          status: 'Pending',
          decision_comment: null,
          requested_at: '2026-12-11T00:00:00Z',
          decided_at: null,
        },
      ],
      error: null,
    })
    const eqStatus = vi.fn().mockReturnValue({ order })
    const eqReviewer = vi.fn().mockReturnValue({ eq: eqStatus })
    const eqWs = vi.fn().mockReturnValue({ eq: eqReviewer })
    const select = vi.fn().mockReturnValue({ eq: eqWs })
    const client = { from: vi.fn().mockReturnValue({ select }) } as unknown as SupabaseClient

    const res = await fetchPendingApprovalsForReviewer(client, WS_A, USER_2)
    expect(res.error).toBeNull()
    expect(res.data).toHaveLength(1)
    expect(eqWs).toHaveBeenCalledWith('workspace_id', WS_A)
    expect(eqReviewer).toHaveBeenCalledWith('reviewer_id', USER_2)
    expect(eqStatus).toHaveBeenCalledWith('status', 'Pending')
  })
})
