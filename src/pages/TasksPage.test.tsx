import '@testing-library/jest-dom/vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { TasksPage } from './TasksPage'

const mockFetchTasks = vi.fn()
const mockFetchProjects = vi.fn()
let currentWorkspaceId = 'ws-1'

vi.mock('@/lib/supabase', () => ({
  supabase: {},
  isSupabaseConfigured: true,
}))

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'test@karyasetu.in' },
    isConfigured: true,
  }),
}))

vi.mock('@/features/workspaces/WorkspaceContext', () => ({
  useWorkspace: () => ({
    activeWorkspace: { id: currentWorkspaceId, name: `Workspace ${currentWorkspaceId}`, role: 'owner' },
  }),
}))

vi.mock('@/features/projects/projectTaskService', () => ({
  fetchWorkspaceTasks: (...args: unknown[]) => mockFetchTasks(...args),
  fetchWorkspaceProjects: (...args: unknown[]) => mockFetchProjects(...args),
  createWorkspaceTask: vi.fn(),
  updateWorkspaceTaskStatus: vi.fn(),
}))

describe('TasksPage states & workspace isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentWorkspaceId = 'ws-1'
    mockFetchProjects.mockResolvedValue({ data: [{ id: 'p1', name: 'Core' }], error: null })
  })

  it('renders loading state initially', () => {
    mockFetchTasks.mockReturnValue(new Promise(() => {}))
    render(<TasksPage />)
    expect(screen.getByText(/Loading tasks/i)).toBeInTheDocument()
  })

  it('renders empty state when no tasks exist and never shows demo data', async () => {
    mockFetchTasks.mockResolvedValue({ data: [], error: null })
    render(<TasksPage />)
    await waitFor(() => {
      expect(screen.getByText(/No tasks in this view/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/Verify GST invoice export schema/i)).not.toBeInTheDocument()
  })

  it('renders error state when Supabase query fails (never falls back to demo data)', async () => {
    mockFetchTasks.mockResolvedValue({ data: [], error: 'Permission denied by RLS' })
    render(<TasksPage />)
    await waitFor(() => {
      expect(screen.getByText(/Permission denied by RLS/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/Verify GST invoice export schema/i)).not.toBeInTheDocument()
  })

  it('renders fetched tasks on success', async () => {
    mockFetchTasks.mockResolvedValue({
      data: [
        {
          id: 't1',
          workspaceId: 'ws-1',
          projectId: 'p1',
          projectName: 'Core',
          title: 'Real Supabase Task',
          status: 'Todo',
          priority: 'High',
          dueDate: '2026-12-10',
        },
      ],
      error: null,
    })
    render(<TasksPage />)
    await waitFor(() => {
      expect(screen.getByText('Real Supabase Task')).toBeInTheDocument()
    })
  })

  it('ignores stale responses when switching workspaces rapidly', async () => {
    let resolveWs1!: (val: unknown) => void
    const ws1Promise = new Promise((res) => {
      resolveWs1 = res
    })

    mockFetchTasks.mockImplementation((_client: unknown, wsId: string) => {
      if (wsId === 'ws-1') return ws1Promise
      return Promise.resolve({
        data: [
          {
            id: 't-ws2',
            workspaceId: 'ws-2',
            projectId: 'p2',
            projectName: 'WS2',
            title: 'Workspace B Task',
            status: 'Todo',
            priority: 'Medium',
            dueDate: null,
          },
        ],
        error: null,
      })
    })

    const { rerender } = render(<TasksPage />)
    currentWorkspaceId = 'ws-2'
    rerender(<TasksPage />)

    await waitFor(() => {
      expect(screen.getByText('Workspace B Task')).toBeInTheDocument()
    })

    // Resolve slow Workspace A response after Workspace B is already rendered
    resolveWs1({
      data: [
        {
          id: 't-ws1',
          workspaceId: 'ws-1',
          projectId: 'p1',
          projectName: 'WS1',
          title: 'Stale Workspace A Task',
          status: 'Todo',
          priority: 'Low',
          dueDate: null,
        },
      ],
      error: null,
    })

    await waitFor(() => {
      expect(screen.getByText('Workspace B Task')).toBeInTheDocument()
      expect(screen.queryByText('Stale Workspace A Task')).not.toBeInTheDocument()
    })
  })
})
