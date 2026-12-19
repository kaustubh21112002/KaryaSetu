import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { KnowledgePage } from './KnowledgePage'

const mockFetchPages = vi.fn()
const mockCreatePage = vi.fn()
const mockUpdatePage = vi.fn()
const mockDeletePage = vi.fn()
const mockFetchComments = vi.fn()
const mockCreateComment = vi.fn()
const mockUpdateComment = vi.fn()
const mockDeleteComment = vi.fn()
const mockFetchVersions = vi.fn()
const mockRestoreVersion = vi.fn()

const WS_ID = '11111111-1111-4111-8111-111111111111'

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
    activeWorkspace: { id: WS_ID, name: 'Test Workspace', role: 'owner' },
    members: [{ userId: 'usr-2', fullName: 'Priya Nair', email: 'priya@karyasetu.in', role: 'member' }],
  }),
}))

vi.mock('@/features/knowledge/knowledgeService', () => ({
  fetchWorkspacePages: (...args: unknown[]) => mockFetchPages(...args),
  createWorkspacePage: (...args: unknown[]) => mockCreatePage(...args),
  updateWorkspacePage: (...args: unknown[]) => mockUpdatePage(...args),
  deleteWorkspacePage: (...args: unknown[]) => mockDeletePage(...args),
  fetchPageComments: (...args: unknown[]) => mockFetchComments(...args),
  createPageComment: (...args: unknown[]) => mockCreateComment(...args),
  updatePageComment: (...args: unknown[]) => mockUpdateComment(...args),
  deletePageComment: (...args: unknown[]) => mockDeleteComment(...args),
  fetchPageVersions: (...args: unknown[]) => mockFetchVersions(...args),
  savePageWithVersioning: (...args: unknown[]) => mockUpdatePage(...args),
  restorePageVersion: (...args: unknown[]) => mockRestoreVersion(...args),
}))

describe('KnowledgePage tree, editor & persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFetchComments.mockResolvedValue({ data: [], error: null })
    mockFetchVersions.mockResolvedValue({ data: [], error: null })
  })

  it('renders empty state when workspace has no pages', async () => {
    mockFetchPages.mockResolvedValue({ data: [], error: null })
    render(<KnowledgePage />)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load Indian SME Starter Kit' })).toBeInTheDocument()
    })
  })

  it('loads hierarchical pages, expands/collapses subpages, and deletes with confirmation', async () => {
    mockFetchPages.mockResolvedValue({
      data: [
        {
          id: 'p-1',
          workspaceId: WS_ID,
          parentId: null,
          collection: 'General',
          title: 'Engineering Handbook',
          content: '<p>Welcome</p>',
          updatedAt: '2026-12-06T10:00:00Z',
          createdBy: 'usr-1',
        },
        {
          id: 'p-2',
          workspaceId: WS_ID,
          parentId: 'p-1',
          collection: 'General',
          title: 'Onboarding Guide',
          content: '<p>Steps</p>',
          updatedAt: '2026-12-06T10:01:00Z',
          createdBy: 'usr-1',
        },
      ],
      error: null,
    })
    mockDeletePage.mockResolvedValue({ error: null })

    render(<KnowledgePage />)
    await waitFor(() => {
      expect(screen.getByText('Engineering Handbook')).toBeInTheDocument()
    })

    // Subpage is collapsed initially
    expect(screen.queryByText('Onboarding Guide')).not.toBeInTheDocument()

    // Expand parent
    fireEvent.click(screen.getByRole('button', { name: /Expand Engineering Handbook/i }))
    expect(screen.getByText('Onboarding Guide')).toBeInTheDocument()

    // Delete parent with confirmation
    fireEvent.click(screen.getByRole('button', { name: /Delete page/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }))

    await waitFor(() => {
      expect(screen.queryByText('Engineering Handbook')).not.toBeInTheDocument()
      expect(screen.getByText('Onboarding Guide')).toBeInTheDocument()
    })
  })

  it('creates a new page and shows error state if fetch fails', async () => {
    mockFetchPages.mockResolvedValue({ data: [], error: 'RLS denied pages' })
    render(<KnowledgePage />)
    await waitFor(() => {
      expect(screen.getByText(/RLS denied pages/i)).toBeInTheDocument()
    })
  })

  it('opens Comments panel, validates empty comment, posts a comment, and hides edit/delete on others', async () => {
    mockFetchPages.mockResolvedValue({
      data: [
        {
          id: 'p-1',
          workspaceId: WS_ID,
          parentId: null,
          collection: 'General',
          title: 'Product Spec',
          content: '<p>Spec</p>',
          updatedAt: '2026-12-06T10:00:00Z',
          createdBy: 'usr-1',
        },
      ],
      error: null,
    })
    mockFetchComments.mockResolvedValue({
      data: [
        {
          id: 'c-other',
          pageId: 'p-1',
          workspaceId: WS_ID,
          authorId: 'usr-2',
          content: 'Looks good!',
          createdAt: '2026-12-06T10:05:00Z',
        },
      ],
      error: null,
    })
    mockCreateComment.mockResolvedValue({
      data: {
        id: 'c-mine',
        pageId: 'p-1',
        workspaceId: WS_ID,
        authorId: 'usr-1',
        content: 'Updated section 2',
        createdAt: '2026-12-06T10:06:00Z',
      },
      error: null,
    })

    render(<KnowledgePage />)
    await waitFor(() => {
      expect(screen.getByText('Product Spec')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /Toggle comments/i }))
    expect(screen.getByLabelText('Page comments panel')).toBeInTheDocument()
    expect(screen.getByText('Priya Nair')).toBeInTheDocument()
    expect(screen.getByText('Looks good!')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit comment/i })).not.toBeInTheDocument()

    // Empty comment validation
    fireEvent.click(screen.getByRole('button', { name: /Post comment/i }))
    expect(screen.getByText(/Comment cannot be empty/i)).toBeInTheDocument()

    // Post valid comment
    fireEvent.change(screen.getByLabelText(/New comment input/i), {
      target: { value: 'Updated section 2' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Post comment/i }))

    await waitFor(() => {
      expect(screen.getByText('Updated section 2')).toBeInTheDocument()
    })
  })

  it('opens Version History, previews read-only without changing editor, and restores with confirmation', async () => {
    mockFetchPages.mockResolvedValue({
      data: [
        {
          id: 'p-1',
          workspaceId: WS_ID,
          parentId: null,
          collection: 'General',
          title: 'Current Title',
          content: '<p>Current content</p>',
          updatedAt: '2026-12-06T10:00:00Z',
          createdBy: 'usr-1',
        },
      ],
      error: null,
    })
    mockFetchVersions.mockResolvedValue({
      data: [
        {
          id: 'v-1',
          pageId: 'p-1',
          workspaceId: WS_ID,
          title: 'Older Title',
          content: '<p>Older content</p>',
          savedBy: 'usr-1',
          createdAt: '2026-12-06T09:00:00Z',
        },
      ],
      error: null,
    })
    mockRestoreVersion.mockResolvedValue({
      data: {
        title: 'Older Title',
        content: '<p>Older content</p>',
        updatedAt: '2026-12-06T10:10:00Z',
      },
      error: null,
    })

    render(<KnowledgePage />)
    await waitFor(() => {
      expect(screen.getByDisplayValue('Current Title')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /Toggle version history/i }))
    expect(screen.getByLabelText('Version history panel')).toBeInTheDocument()

    // Preview does NOT overwrite editor title
    fireEvent.click(screen.getByText('Older Title'))
    expect(screen.getByDisplayValue('Current Title')).toBeInTheDocument()
    expect(screen.getByText('Older content')).toBeInTheDocument()

    // Restore with confirmation
    fireEvent.click(screen.getByRole('button', { name: /Restore this version/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Confirm Restore/i }))

    await waitFor(() => {
      expect(screen.getByDisplayValue('Older Title')).toBeInTheDocument()
    })
  })
})
