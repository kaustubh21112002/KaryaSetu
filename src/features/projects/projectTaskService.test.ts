import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createWorkspaceProject,
  createWorkspaceTask,
  fetchWorkspaceProjects,
  fetchWorkspaceTasks,
} from './projectTaskService'

function createMockClient(overrides: Record<string, unknown> = {}) {
  return {
    from: vi.fn(() => overrides),
  } as unknown as SupabaseClient
}

describe('projectTaskService (unit tests with mocked Supabase)', () => {
  it('requires workspaceId when fetching projects or tasks', async () => {
    const client = createMockClient()
    const projRes = await fetchWorkspaceProjects(client, '')
    const taskRes = await fetchWorkspaceTasks(client, '')

    expect(projRes.error).toBe('Workspace ID is required.')
    expect(taskRes.error).toBe('Workspace ID is required.')
  })

  it('validates project name length before inserting', async () => {
    const client = createMockClient()
    const res = await createWorkspaceProject(client, {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr-1',
      name: 'A',
    })
    expect(res.data).toBeNull()
    expect(res.error).toBe('Project name must be at least 2 characters.')
  })

  it('rejects non-UUID workspace IDs such as demo "ws-1"', async () => {
    const client = createMockClient()
    const res = await createWorkspaceProject(client, {
      workspaceId: 'ws-1',
      userId: 'usr-1',
      name: 'Valid Name',
    })
    expect(res.data).toBeNull()
    expect(res.error).toBe('Invalid workspace ID. Please select or create a valid workspace.')
  })

  it('rejects task creation when target project is not in the active workspace', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    }
    const client = createMockClient(chain)

    const res = await createWorkspaceTask(client, {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: 'usr-1',
      projectId: 'proj-other-ws',
      title: 'Cross-workspace task',
    })

    expect(res.data).toBeNull()
    expect(res.error).toBe('Selected project does not belong to the active workspace.')
  })

  it('returns Supabase error messages cleanly on fetch failure', async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: null, error: { message: 'RLS denied' } }),
    }
    const client = createMockClient(chain)

    const res = await fetchWorkspaceProjects(client, 'ws-1')
    expect(res.data).toEqual([])
    expect(res.error).toBe('RLS denied')
  })
})
