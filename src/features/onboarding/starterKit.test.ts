import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyStarterKit } from '@/features/onboarding/applyStarterKit'
import * as starterKitsModule from '@/features/onboarding/starterKits'

const mockFetchWorkspaceChannels = vi.fn()
const mockCreateWorkspaceChannel = vi.fn()
const mockFetchWorkspaceProjects = vi.fn()
const mockCreateWorkspaceProject = vi.fn()
const mockFetchWorkspacePages = vi.fn()
const mockCreateWorkspacePage = vi.fn()

vi.mock('@/features/messaging/messagingService', () => ({
  fetchWorkspaceChannels: (...args: unknown[]) => mockFetchWorkspaceChannels(...args),
  createWorkspaceChannel: (...args: unknown[]) => mockCreateWorkspaceChannel(...args),
}))

vi.mock('@/features/projects/projectTaskService', () => ({
  fetchWorkspaceProjects: (...args: unknown[]) => mockFetchWorkspaceProjects(...args),
  createWorkspaceProject: (...args: unknown[]) => mockCreateWorkspaceProject(...args),
}))

vi.mock('@/features/knowledge/knowledgeService', () => ({
  fetchWorkspacePages: (...args: unknown[]) => mockFetchWorkspacePages(...args),
  createWorkspacePage: (...args: unknown[]) => mockCreateWorkspacePage(...args),
}))

const mockClient = {} as SupabaseClient
const WORKSPACE_ID = '00000000-0000-0000-0000-000000000001'
const USER_ID = '00000000-0000-0000-0000-000000000002'

describe('applyStarterKit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFetchWorkspaceChannels.mockResolvedValue({ data: [], error: null })
    mockFetchWorkspaceProjects.mockResolvedValue({ data: [], error: null })
    mockFetchWorkspacePages.mockResolvedValue({ data: [], error: null })
    mockCreateWorkspaceChannel.mockResolvedValue({ data: { id: 'ch-1' }, error: null })
    mockCreateWorkspaceProject.mockResolvedValue({ data: { id: 'pr-1' }, error: null })
    mockCreateWorkspacePage.mockResolvedValue({ data: { id: 'pg-1' }, error: null })
  })

  it('creates every starter item when the workspace is empty', async () => {
    const result = await applyStarterKit(WORKSPACE_ID, USER_ID, mockClient)

    expect(result.created).toEqual([
      'sales-leads',
      'gst-compliance',
      'Q4 Sprint Board',
      'Employee SOP Wiki',
    ])
    expect(result.skipped).toEqual([])
    expect(mockCreateWorkspaceChannel).toHaveBeenCalledTimes(2)
    expect(mockCreateWorkspaceProject).toHaveBeenCalledTimes(1)
    expect(mockCreateWorkspacePage).toHaveBeenCalledTimes(1)
  })

  it('second run creates nothing and skips everything', async () => {
    mockFetchWorkspaceChannels.mockResolvedValue({
      data: [
        { id: 'c1', workspaceId: WORKSPACE_ID, name: 'sales-leads', description: '', isPrivate: false },
        { id: 'c2', workspaceId: WORKSPACE_ID, name: 'gst-compliance', description: '', isPrivate: false },
      ],
      error: null,
    })
    mockFetchWorkspaceProjects.mockResolvedValue({
      data: [
        { id: 'p1', workspaceId: WORKSPACE_ID, name: 'Q4 Sprint Board', description: '', status: 'On Track', progress: 0, dueDate: null },
      ],
      error: null,
    })
    mockFetchWorkspacePages.mockResolvedValue({
      data: [
        { id: 'k1', workspaceId: WORKSPACE_ID, parentId: null, collection: 'Operations', title: 'Employee SOP Wiki', content: '', updatedAt: '', createdBy: USER_ID },
      ],
      error: null,
    })

    const result = await applyStarterKit(WORKSPACE_ID, USER_ID, mockClient)

    expect(result.created).toEqual([])
    expect(result.skipped).toEqual([
      'sales-leads',
      'gst-compliance',
      'Q4 Sprint Board',
      'Employee SOP Wiki',
    ])
    expect(mockCreateWorkspaceChannel).toHaveBeenCalledTimes(0)
    expect(mockCreateWorkspaceProject).toHaveBeenCalledTimes(0)
    expect(mockCreateWorkspacePage).toHaveBeenCalledTimes(0)
  })

  it('skips duplicates reported by the database unique index', async () => {
    mockCreateWorkspaceChannel
      .mockResolvedValueOnce({
        data: null,
        error: 'duplicate key value violates unique constraint',
      })
      .mockResolvedValueOnce({ data: { id: 'ch-2' }, error: null })

    const result = await applyStarterKit(WORKSPACE_ID, USER_ID, mockClient)

    expect(result.skipped).toContain('sales-leads')
    expect(result.created).toContain('gst-compliance')
  })

  it('throws with the item name when a non-duplicate error occurs', async () => {
    mockCreateWorkspaceProject.mockResolvedValue({ data: null, error: 'permission denied' })

    await expect(applyStarterKit(WORKSPACE_ID, USER_ID, mockClient)).rejects.toThrow(
      /Q4 Sprint Board.*permission denied/
    )
  })

  it('throws with the item name when a fetch fails', async () => {
    mockFetchWorkspaceChannels.mockResolvedValue({ data: null, error: 'network down' })

    await expect(applyStarterKit(WORKSPACE_ID, USER_ID, mockClient)).rejects.toThrow(
      /reading channels.*network down/
    )
  })

  it('name matching ignores case', async () => {
    mockFetchWorkspaceChannels.mockResolvedValue({
      data: [
        { id: 'c1', workspaceId: WORKSPACE_ID, name: 'SALES-LEADS', description: '', isPrivate: false },
      ],
      error: null,
    })

    const result = await applyStarterKit(WORKSPACE_ID, USER_ID, mockClient)

    expect(result.skipped).toContain('sales-leads')
    expect(mockCreateWorkspaceChannel).toHaveBeenCalledTimes(1)
    expect(mockCreateWorkspaceChannel).toHaveBeenCalledWith(
      mockClient,
      expect.objectContaining({ name: 'gst-compliance' })
    )
  })

  it('STARTER_KIT exports no components', () => {
    expect(Object.keys(starterKitsModule.STARTER_KIT)).toEqual([
      'channels',
      'projects',
      'knowledgePages',
    ])
    for (const value of Object.values(starterKitsModule)) {
      expect(typeof value).not.toBe('function')
    }
  })
})
