import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ProjectsPage } from './ProjectsPage'

const mockFetchProjects = vi.fn()
const mockCreateProject = vi.fn()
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
  fetchWorkspaceProjects: (...args: unknown[]) => mockFetchProjects(...args),
  createWorkspaceProject: (...args: unknown[]) => mockCreateProject(...args),
}))

describe('ProjectsPage states, workspace isolation & New Project dialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentWorkspaceId = 'ws-1'
  })

  it('renders loading state initially', () => {
    mockFetchProjects.mockReturnValue(new Promise(() => {}))
    render(<ProjectsPage />)
    expect(screen.getByText(/Loading projects/i)).toBeInTheDocument()
  })

  it('renders empty state when no projects exist and never shows demo data', async () => {
    mockFetchProjects.mockResolvedValue({ data: [], error: null })
    render(<ProjectsPage />)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load Indian SME Starter Kit' })).toBeInTheDocument()
    })
    expect(screen.queryByText(/Merchant Dashboard v2/i)).not.toBeInTheDocument()
  })

  it('renders error state when Supabase query fails', async () => {
    mockFetchProjects.mockResolvedValue({ data: [], error: 'RLS policy violation' })
    render(<ProjectsPage />)
    await waitFor(() => {
      expect(screen.getByText(/RLS policy violation/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/Merchant Dashboard v2/i)).not.toBeInTheDocument()
  })

  it('ignores stale responses when switching workspaces rapidly', async () => {
    let resolveWs1!: (val: unknown) => void
    const ws1Promise = new Promise((res) => {
      resolveWs1 = res
    })

    mockFetchProjects.mockImplementation((_client: unknown, wsId: string) => {
      if (wsId === 'ws-1') return ws1Promise
      return Promise.resolve({
        data: [
          {
            id: 'p-ws2',
            workspaceId: 'ws-2',
            name: 'Workspace B Project',
            description: 'Active',
            status: 'On Track',
            progress: 50,
            dueDate: null,
          },
        ],
        error: null,
      })
    })

    const { rerender } = render(<ProjectsPage />)
    currentWorkspaceId = 'ws-2'
    rerender(<ProjectsPage />)

    await waitFor(() => {
      expect(screen.getByText('Workspace B Project')).toBeInTheDocument()
    })

    resolveWs1({
      data: [
        {
          id: 'p-ws1',
          workspaceId: 'ws-1',
          name: 'Stale Workspace A Project',
          description: 'Old',
          status: 'On Track',
          progress: 10,
          dueDate: null,
        },
      ],
      error: null,
    })

    await waitFor(() => {
      expect(screen.getByText('Workspace B Project')).toBeInTheDocument()
      expect(screen.queryByText('Stale Workspace A Project')).not.toBeInTheDocument()
    })
  })

  it('opens New Project dialog, validates empty name, and closes on Cancel', async () => {
    mockFetchProjects.mockResolvedValue({ data: [], error: null })
    render(<ProjectsPage />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load Indian SME Starter Kit' })).toBeInTheDocument()
    })

    fireEvent.click(screen.getAllByRole('button', { name: /New Project/i })[0])
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Create Project/i }))
    expect(screen.getByText(/Project name must be at least 2 characters/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('creates a project in Supabase and adds it to the list', async () => {
    mockFetchProjects.mockResolvedValue({ data: [], error: null })
    mockCreateProject.mockResolvedValue({
      data: {
        id: 'p-new',
        workspaceId: 'ws-1',
        name: 'Q1 Launch',
        description: 'Core rollout',
        status: 'On Track',
        progress: 0,
        dueDate: null,
      },
      error: null,
    })

    render(<ProjectsPage />)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load Indian SME Starter Kit' })).toBeInTheDocument()
    })

    fireEvent.click(screen.getAllByRole('button', { name: /New Project/i })[0])
    fireEvent.change(screen.getByLabelText(/Project Name/i), { target: { value: 'Q1 Launch' } })
    fireEvent.change(screen.getByLabelText(/Description/i), { target: { value: 'Core rollout' } })
    fireEvent.click(screen.getByRole('button', { name: /Create Project/i }))

    await waitFor(() => {
      expect(screen.getByText('Q1 Launch')).toBeInTheDocument()
      expect(screen.getByText(/Project "Q1 Launch" created/i)).toBeInTheDocument()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('displays an error in the dialog when Supabase creation fails', async () => {
    mockFetchProjects.mockResolvedValue({ data: [], error: null })
    mockCreateProject.mockResolvedValue({ data: null, error: 'RLS insert denied' })

    render(<ProjectsPage />)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load Indian SME Starter Kit' })).toBeInTheDocument()
    })

    fireEvent.click(screen.getAllByRole('button', { name: /New Project/i })[0])
    fireEvent.change(screen.getByLabelText(/Project Name/i), { target: { value: 'Blocked Project' } })
    fireEvent.click(screen.getByRole('button', { name: /Create Project/i }))

    await waitFor(() => {
      expect(screen.getByText(/RLS insert denied/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
