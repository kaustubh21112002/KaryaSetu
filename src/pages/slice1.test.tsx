import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { DashboardPage } from '@/pages/DashboardPage'
import { DeveloperPage } from '@/pages/DeveloperPage'
import { LoginPage } from '@/pages/LoginPage'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

const mockAuth = {
  user: { id: 'user-1', email: 'user@example.com' },
  session: null,
  profile: { id: 'user-1', full_name: '', avatar_url: null, updated_at: '' },
  loading: false,
  isConfigured: true,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  sendPasswordReset: vi.fn(),
  updateProfileName: vi.fn(),
}

const mockWorkspace = {
  activeWorkspace: null as null | { id: string; name: string; role: 'member' | 'owner' },
  workspaces: [],
  members: [],
  invitations: [],
  loading: false,
  error: null,
  setActiveWorkspaceId: vi.fn(),
  createWorkspace: vi.fn(),
  updateWorkspaceName: vi.fn(),
  inviteMember: vi.fn(),
  updateMemberRole: vi.fn(),
  removeMember: vi.fn(),
  refreshWorkspaces: vi.fn(),
}

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('@/features/workspaces/WorkspaceContext', () => ({
  useWorkspace: () => mockWorkspace,
}))

vi.mock('@/features/tasks/taskService', () => ({
  fetchWorkspaceTasks: vi.fn().mockResolvedValue({ data: [], error: null }),
  fetchWorkspaceProjects: vi.fn().mockResolvedValue({ data: [], error: null }),
}))

vi.mock('@/features/tasks/taskApprovalService', () => ({
  fetchPendingApprovalsForReviewer: vi.fn().mockResolvedValue({ data: [], error: null }),
}))

vi.mock('@/features/developer/apiKeyService', () => ({
  fetchWorkspaceApiKeys: vi.fn().mockResolvedValue({ data: [], error: null }),
  createWorkspaceApiKey: vi.fn(),
  revokeWorkspaceApiKey: vi.fn(),
}))

describe('Slice 1 verification', () => {
  beforeEach(() => {
    mockWorkspace.activeWorkspace = null
    mockAuth.profile.full_name = ''
  })

  it('Cmd+K shows "Nothing matches yet" and "Create workspace" for signed-in users with no active workspace', () => {
    render(
      <MemoryRouter>
        <AppShell />
      </MemoryRouter>
    )

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const input = screen.getByPlaceholderText('Search tasks, documents, or projects...')
    fireEvent.change(input, { target: { value: 'zzzz' } })

    expect(screen.getByText('Nothing matches yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create workspace' })).toBeTruthy()
  })

  it('Greeting shows "Welcome" alone when no name and hides Review Tasks when pendingTasksCount is 0', () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    )

    expect(screen.getByRole('heading', { name: 'Welcome' })).toBeTruthy()
    expect(screen.queryByText(/Good evening/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Next: Review Tasks' })).toBeNull()
    const link = screen.getByRole('link', { name: 'Set your name' })
    expect(link.getAttribute('href')).toBe('/app/settings')
  })

  it('Create your first project button calls navigate, not window.location', () => {
    mockNavigate.mockClear()
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    )

    const btn = screen.getByRole('button', { name: 'Create your first project' })
    fireEvent.click(btn)
    expect(mockNavigate).toHaveBeenCalledWith('/app/projects')
  })

  it('Developer button is enabled for non-managers and opens modal explaining Owners/Admins requirement', () => {
    mockWorkspace.activeWorkspace = { id: 'ws-1', name: 'Test WS', role: 'member' }
    render(
      <MemoryRouter>
        <DeveloperPage />
      </MemoryRouter>
    )

    const btn = screen.getByRole('button', { name: 'Generate API Key' })
    expect((btn as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(btn)

    expect(
      screen.getByText('Only workspace Owners and Admins can generate API keys.')
    ).toBeTruthy()
  })

  it('Google SSO button is disabled and shows tooltip when isConfigured is false', () => {
    mockAuth.isConfigured = false
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    )
    const googleBtn = screen.getByRole('button', { name: 'Continue with Google' }) as HTMLButtonElement
    expect(googleBtn.disabled).toBe(true)
    expect(googleBtn.title).toBe('Supabase is not configured in this environment.')
    mockAuth.isConfigured = true
  })
})
