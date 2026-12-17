import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { TasksPage } from './TasksPage'

const mockFetchTasks = vi.fn()
const mockFetchProjects = vi.fn()
const mockCreateTask = vi.fn()
let currentWorkspaceId = '11111111-1111-4111-8111-111111111111'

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
    members: [{ userId: 'usr-1', fullName: 'Aarav Sharma', email: 'aarav@karyasetu.in', role: 'owner' }],
  }),
}))

vi.mock('@/features/projects/projectTaskService', () => ({
  isValidUuid: () => true,
  fetchWorkspaceTasks: (...args: unknown[]) => mockFetchTasks(...args),
  fetchWorkspaceProjects: (...args: unknown[]) => mockFetchProjects(...args),
  createWorkspaceTask: (...args: unknown[]) => mockCreateTask(...args),
  updateWorkspaceTaskStatus: vi.fn(),
}))

vi.mock('@/features/tasks/taskApprovalService', () => ({
  fetchWorkspaceApprovals: vi.fn().mockResolvedValue({ data: [], error: null }),
  requestTaskApproval: vi.fn().mockResolvedValue({ data: null, error: null }),
  decideTaskApproval: vi.fn().mockResolvedValue({ data: null, error: null }),
}))

function renderTasksPage() {
  return render(
    <MemoryRouter>
      <TasksPage />
    </MemoryRouter>
  )
}

describe('TasksPage states, workspace isolation & New Task modal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentWorkspaceId = '11111111-1111-4111-8111-111111111111'
    mockFetchProjects.mockResolvedValue({ data: [{ id: 'p1', name: 'Core' }], error: null })
  })

  it('renders loading state initially', () => {
    mockFetchTasks.mockReturnValue(new Promise(() => {}))
    renderTasksPage()
    expect(screen.getByText(/Loading tasks/i)).toBeInTheDocument()
  })

  it('renders empty state when no tasks exist and never shows demo data', async () => {
    mockFetchTasks.mockResolvedValue({ data: [], error: null })
    renderTasksPage()
    await waitFor(() => {
      expect(screen.getByText(/No tasks in this view/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/Verify GST invoice export schema/i)).not.toBeInTheDocument()
  })

  it('renders error state when Supabase query fails (never falls back to demo data)', async () => {
    mockFetchTasks.mockResolvedValue({ data: [], error: 'Permission denied by RLS' })
    renderTasksPage()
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
          workspaceId: currentWorkspaceId,
          projectId: 'p1',
          projectName: 'Core',
          title: 'Real Supabase Task',
          status: 'Todo',
          priority: 'High',
          dueDate: '2026-12-10',
          linkedMessageId: 'msg-123',
        },
      ],
      error: null,
    })
    renderTasksPage()
    await waitFor(() => {
      expect(screen.getByText('Real Supabase Task')).toBeInTheDocument()
      expect(screen.getByText('From Message')).toBeInTheDocument()
    })
  })

  it('ignores stale responses when switching workspaces rapidly', async () => {
    let resolveWs1!: (val: unknown) => void
    const ws1Promise = new Promise((res) => {
      resolveWs1 = res
    })

    mockFetchTasks.mockImplementation((_client: unknown, wsId: string) => {
      if (wsId === '11111111-1111-4111-8111-111111111111') return ws1Promise
      return Promise.resolve({
        data: [
          {
            id: 't-ws2',
            workspaceId: '22222222-2222-4222-8222-222222222222',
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

    const { rerender } = renderTasksPage()
    currentWorkspaceId = '22222222-2222-4222-8222-222222222222'
    rerender(
      <MemoryRouter>
        <TasksPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Workspace B Task')).toBeInTheDocument()
    })

    resolveWs1({
      data: [
        {
          id: 't-ws1',
          workspaceId: '11111111-1111-4111-8111-111111111111',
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

  it('opens New Task modal, validates empty title, and creates a task in Supabase', async () => {
    mockFetchTasks.mockResolvedValue({ data: [], error: null })
    mockCreateTask.mockResolvedValue({
      data: {
        id: 't-new',
        workspaceId: currentWorkspaceId,
        projectId: 'p1',
        projectName: 'Core',
        title: 'Ship GST Export',
        status: 'Todo',
        priority: 'High',
        dueDate: null,
      },
      error: null,
    })

    renderTasksPage()
    await waitFor(() => {
      expect(screen.getByText(/No tasks in this view/i)).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /New Task/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Create Task/i }))
    expect(screen.getByText(/Task title is required/i)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Task Title/i), { target: { value: 'Ship GST Export' } })
    fireEvent.click(screen.getByRole('button', { name: /Create Task/i }))

    await waitFor(() => {
      expect(screen.getByText('Ship GST Export')).toBeInTheDocument()
      expect(screen.getByText(/Task "Ship GST Export" created/i)).toBeInTheDocument()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
