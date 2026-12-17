import '@testing-library/jest-dom/vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'

const mockFetchProjects = vi.fn()
const mockFetchTasks = vi.fn()
const mockFetchPendingApprovals = vi.fn()
let currentWorkspaceId = '11111111-1111-4111-8111-111111111111'

vi.mock('@/lib/supabase', () => ({
  supabase: {},
  isSupabaseConfigured: true,
}))

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '33333333-3333-4333-8333-333333333333', email: 'reviewer@karyasetu.in' },
    profile: { full_name: 'Riya Verma' },
    isConfigured: true,
  }),
}))

vi.mock('@/features/workspaces/WorkspaceContext', () => ({
  useWorkspace: () => ({
    activeWorkspace: { id: currentWorkspaceId, name: `Workspace ${currentWorkspaceId}`, role: 'admin' },
    members: [
      { userId: '33333333-3333-4333-8333-333333333333', fullName: 'Riya Verma', email: 'reviewer@karyasetu.in', role: 'admin' },
      { userId: '44444444-4444-4444-8444-444444444444', fullName: 'Aarav Sharma', email: 'aarav@karyasetu.in', role: 'owner' },
    ],
  }),
}))

vi.mock('@/features/projects/projectTaskService', () => ({
  isValidUuid: () => true,
  fetchWorkspaceProjects: (...args: unknown[]) => mockFetchProjects(...args),
  fetchWorkspaceTasks: (...args: unknown[]) => mockFetchTasks(...args),
}))

vi.mock('@/features/tasks/taskApprovalService', () => ({
  fetchPendingApprovalsForReviewer: (...args: unknown[]) => mockFetchPendingApprovals(...args),
}))

function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  )
}

describe('DashboardPage Pending Approvals', () => {
  beforeEach(() => {
    currentWorkspaceId = '11111111-1111-4111-8111-111111111111'
    mockFetchProjects.mockReset()
    mockFetchTasks.mockReset()
    mockFetchPendingApprovals.mockReset()
  })

  it('renders pending approvals assigned to the current reviewer', async () => {
    mockFetchProjects.mockResolvedValue({ data: [], error: null })
    mockFetchTasks.mockResolvedValue({
      data: [{ id: 't1', workspaceId: currentWorkspaceId, projectId: 'p1', projectName: 'Ops', title: 'Approve GST Filing', status: 'Review', priority: 'High', dueDate: null }],
      error: null,
    })
    mockFetchPendingApprovals.mockResolvedValue({
      data: [
        {
          id: 'a1',
          workspaceId: currentWorkspaceId,
          taskId: 't1',
          requestedBy: '44444444-4444-4444-8444-444444444444',
          reviewerId: '33333333-3333-4333-8333-333333333333',
          status: 'Pending',
          decisionComment: null,
          requestedAt: '2026-12-11T00:00:00Z',
          decidedAt: null,
        },
      ],
      error: null,
    })

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('Pending Approvals')).toBeInTheDocument()
      expect(screen.getAllByText('Approve GST Filing').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText(/Requested by Aarav Sharma/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Review' })).toBeInTheDocument()
    })
  })

  it('renders empty state when no pending approvals exist and error state on failure', async () => {
    mockFetchProjects.mockResolvedValue({ data: [], error: null })
    mockFetchTasks.mockResolvedValue({ data: [], error: null })
    mockFetchPendingApprovals.mockResolvedValue({ data: [], error: null })

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('No pending approvals assigned to you.')).toBeInTheDocument()
    })

    mockFetchPendingApprovals.mockResolvedValue({ data: [], error: 'Failed to load approvals' })
    currentWorkspaceId = '22222222-2222-4222-8222-222222222222'
    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('Failed to load approvals')).toBeInTheDocument()
    })
  })
})
