import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createWorkspacePage,
  deleteWorkspacePage,
  fetchWorkspacePages,
  updateWorkspacePage,
} from './knowledgeService'

function createMockClient(overrides: Record<string, unknown> = {}) {
  return {
    from: vi.fn(() => overrides),
  } as unknown as SupabaseClient
}

describe('knowledgeService', () => {
  it('rejects missing or non-UUID workspaceId', async () => {
    const client = createMockClient()
    const res1 = await fetchWorkspacePages(client, '')
    const res2 = await fetchWorkspacePages(client, 'ws-1')
    expect(res1.error).toBe('Workspace ID is required.')
    expect(res2.error).toBe('Invalid workspace ID.')
  })

  it('creates a nested page with parentId scoped to workspaceId', async () => {
    const insertMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'page-child',
            workspace_id: '11111111-1111-4111-8111-111111111111',
            parent_id: 'page-parent',
            collection: 'General',
            title: 'Subpage',
            content: '<p></p>',
            updated_at: '2026-12-06T10:00:00Z',
            created_by: 'usr-1',
          },
          error: null,
        }),
      }),
    })

    const client = createMockClient({ insert: insertMock })
    const res = await createWorkspacePage(client, {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr-1',
      parentId: 'page-parent',
      title: 'Subpage',
    })

    expect(res.error).toBeNull()
    expect(res.data?.parentId).toBe('page-parent')
  })

  it('propagates RLS errors on update and delete', async () => {
    const updateChain = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: 'RLS denied update' } }),
    }
    const updRes = await updateWorkspacePage(createMockClient(updateChain), {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      pageId: 'p1',
      userId: 'usr-1',
      title: 'Edited',
      content: '<p>Hi</p>',
    })
    expect(updRes.error).toBe('RLS denied update')

    const delChain = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: { message: 'RLS denied delete' } }),
    }
    // Second .eq() returns the promise
    delChain.eq = vi.fn().mockReturnValueOnce(delChain).mockResolvedValueOnce({
      error: { message: 'RLS denied delete' },
    })
    const delRes = await deleteWorkspacePage(createMockClient(delChain), {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      pageId: 'p1',
    })
    expect(delRes.error).toBe('RLS denied delete')
  })
})
