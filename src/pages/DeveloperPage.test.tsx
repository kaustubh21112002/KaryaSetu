import '@testing-library/jest-dom/vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { DeveloperPage } from './DeveloperPage'

const mockFetchKeys = vi.fn()
let currentWorkspaceId = 'ws-1'

vi.mock('@/lib/supabase', () => ({
  supabase: {},
  isSupabaseConfigured: true,
}))

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'usr-1', email: 'owner@karyasetu.in' },
    isConfigured: true,
  }),
}))

vi.mock('@/features/workspaces/WorkspaceContext', () => ({
  useWorkspace: () => ({
    activeWorkspace: { id: currentWorkspaceId, name: `Workspace ${currentWorkspaceId}`, role: 'owner' },
  }),
}))

vi.mock('@/features/developer/apiKeyService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/developer/apiKeyService')>()
  return {
    ...actual,
    fetchWorkspaceApiKeys: (...args: unknown[]) => mockFetchKeys(...args),
    createWorkspaceApiKey: vi.fn(),
    revokeWorkspaceApiKey: vi.fn(),
  }
})

describe('DeveloperPage states & workspace isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentWorkspaceId = 'ws-1'
  })

  it('renders loading state initially', () => {
    mockFetchKeys.mockReturnValue(new Promise(() => {}))
    render(<DeveloperPage />)
    expect(screen.getByText(/Loading API keys/i)).toBeInTheDocument()
  })

  it('renders empty state when no API keys exist', async () => {
    mockFetchKeys.mockResolvedValue({ data: [], error: null })
    render(<DeveloperPage />)
    await waitFor(() => {
      expect(screen.getByText(/No API keys yet/i)).toBeInTheDocument()
    })
  })

  it('renders error state when Supabase query fails', async () => {
    mockFetchKeys.mockResolvedValue({ data: [], error: 'RLS denied api_keys' })
    render(<DeveloperPage />)
    await waitFor(() => {
      expect(screen.getByText(/RLS denied api_keys/i)).toBeInTheDocument()
    })
  })

  it('ignores stale responses when switching workspaces rapidly', async () => {
    let resolveWs1!: (val: unknown) => void
    const ws1Promise = new Promise((res) => {
      resolveWs1 = res
    })

    mockFetchKeys.mockImplementation((_client: unknown, wsId: string) => {
      if (wsId === 'ws-1') return ws1Promise
      return Promise.resolve({
        data: [
          {
            id: 'k-2',
            workspaceId: 'ws-2',
            name: 'Workspace B Key',
            keyPrefix: 'ks_live_bbbbbbbb',
            scopes: ['tasks:read'],
            expiresAt: null,
            revokedAt: null,
            lastUsedAt: null,
            createdAt: '2026-12-03T00:00:00Z',
          },
        ],
        error: null,
      })
    })

    const { rerender } = render(<DeveloperPage />)
    currentWorkspaceId = 'ws-2'
    rerender(<DeveloperPage />)

    await waitFor(() => {
      expect(screen.getByText('Workspace B Key')).toBeInTheDocument()
    })

    resolveWs1({
      data: [
        {
          id: 'k-1',
          workspaceId: 'ws-1',
          name: 'Stale Workspace A Key',
          keyPrefix: 'ks_live_aaaaaaaa',
          scopes: ['tasks:read'],
          expiresAt: null,
          revokedAt: null,
          lastUsedAt: null,
          createdAt: '2026-12-03T00:00:00Z',
        },
      ],
      error: null,
    })

    await waitFor(() => {
      expect(screen.getByText('Workspace B Key')).toBeInTheDocument()
      expect(screen.queryByText('Stale Workspace A Key')).not.toBeInTheDocument()
    })
  })
})
