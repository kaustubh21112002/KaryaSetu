import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { queryWorkspaceKnowledgeForRag } from './ragService'

const WS_A = '11111111-1111-4111-8111-111111111111'
const WS_B = '22222222-2222-4222-8222-222222222222'
const USER_1 = '33333333-3333-4333-8333-333333333333'

function makeMockClient(rows: Array<Record<string, unknown>>) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    then: (resolve: (val: { data: unknown; error: null }) => void) =>
      resolve({ data: rows, error: null }),
  }
  return {
    from: vi.fn().mockReturnValue(chain),
  } as unknown as SupabaseClient
}

describe('ragService workspace & ACL isolation', () => {
  it('rejects invalid workspaceId or userId', async () => {
    const client = makeMockClient([])
    const res = await queryWorkspaceKnowledgeForRag(client, {
      workspaceId: 'not-a-uuid',
      userId: USER_1,
      userRole: 'member',
      query: 'SOP',
    })
    expect(res.error).toBeTruthy()
    expect(res.data).toEqual([])
  })

  it('filters out cross-workspace rows and restricted pages for guests', async () => {
    const client = makeMockClient([
      { id: 'p1', workspace_id: WS_A, title: 'Public SOP', content: '<p>Hello</p>', is_restricted: false },
      { id: 'p2', workspace_id: WS_A, title: 'Secret SOP', content: '<p>Secret</p>', is_restricted: true },
      { id: 'p3', workspace_id: WS_B, title: 'Other WS SOP', content: '<p>Leak</p>', is_restricted: false },
    ])

    const res = await queryWorkspaceKnowledgeForRag(client, {
      workspaceId: WS_A,
      userId: USER_1,
      userRole: 'guest',
      query: 'SOP',
    })

    expect(res.error).toBeNull()
    expect(res.data).toHaveLength(1)
    expect(res.data[0].id).toBe('p1')
    expect(res.data[0].workspaceId).toBe(WS_A)
  })
})
