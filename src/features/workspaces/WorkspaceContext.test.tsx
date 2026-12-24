import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkspaceProvider, useWorkspace } from './WorkspaceContext'

const mockFrom = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}))

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'owner@example.com' },
    isConfigured: true,
  }),
}))

function Probe() {
  const { members } = useWorkspace()
  return (
    <div>
      <div data-testid="member-count">{members.length}</div>
      <div data-testid="member-names">{members.map((m) => m.fullName).join(',')}</div>
    </div>
  )
}

describe('WorkspaceContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps members empty and logs console.error when workspace_members query fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    mockFrom.mockImplementation((table: string) => {
      if (table === 'workspace_members') {
        return {
          select: (cols: string) => {
            if (cols.includes('workspaces')) {
              return {
                eq: () =>
                  Promise.resolve({
                    data: [
                      {
                        role: 'owner',
                        workspaces: { id: 'ws-1', name: 'Acme', slug: 'acme' },
                      },
                    ],
                    error: null,
                  }),
              }
            }
            return {
              eq: () =>
                Promise.resolve({
                  data: null,
                  error: { message: 'boom' },
                }),
            }
          },
        }
      }
      if (table === 'workspace_invitations') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => Promise.resolve({ data: [], error: null }),
            }),
          }),
        }
      }
      return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }
    })

    render(
      <WorkspaceProvider>
        <Probe />
      </WorkspaceProvider>
    )

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Failed to load workspace members:', 'boom')
    })
    expect(screen.getByTestId('member-count')).toHaveTextContent('0')
  })

  it('loads two members with their profile names from separate queries', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'workspace_members') {
        return {
          select: (cols: string) => {
            if (cols.includes('workspaces')) {
              return {
                eq: () =>
                  Promise.resolve({
                    data: [
                      {
                        role: 'owner',
                        workspaces: { id: 'ws-1', name: 'Acme', slug: 'acme' },
                      },
                    ],
                    error: null,
                  }),
              }
            }
            return {
              eq: () =>
                Promise.resolve({
                  data: [
                    { id: 'm-1', user_id: 'user-1', role: 'owner' },
                    { id: 'm-2', user_id: 'user-2', role: 'member' },
                  ],
                  error: null,
                }),
            }
          },
        }
      }
      if (table === 'profiles') {
        return {
          select: () => ({
            in: () =>
              Promise.resolve({
                data: [
                  { id: 'user-1', full_name: 'Asha Rao', email: 'asha@example.com' },
                  { id: 'user-2', full_name: 'Vikram Patel', email: 'vikram@example.com' },
                ],
                error: null,
              }),
          }),
        }
      }
      if (table === 'workspace_invitations') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => Promise.resolve({ data: [], error: null }),
            }),
          }),
        }
      }
      return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }
    })

    render(
      <WorkspaceProvider>
        <Probe />
      </WorkspaceProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('member-count')).toHaveTextContent('2')
    })
    expect(screen.getByTestId('member-names')).toHaveTextContent('Asha Rao,Vikram Patel')
  })

  it('keeps member count and uses fallback names when profiles query fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    mockFrom.mockImplementation((table: string) => {
      if (table === 'workspace_members') {
        return {
          select: (cols: string) => {
            if (cols.includes('workspaces')) {
              return {
                eq: () =>
                  Promise.resolve({
                    data: [
                      {
                        role: 'owner',
                        workspaces: { id: 'ws-1', name: 'Acme', slug: 'acme' },
                      },
                    ],
                    error: null,
                  }),
              }
            }
            return {
              eq: () =>
                Promise.resolve({
                  data: [
                    { id: 'm-1', user_id: 'user-1', role: 'owner' },
                    { id: 'm-2', user_id: 'user-2', role: 'member' },
                  ],
                  error: null,
                }),
            }
          },
        }
      }
      if (table === 'profiles') {
        return {
          select: () => ({
            in: () =>
              Promise.resolve({
                data: null,
                error: { message: 'profiles blocked' },
              }),
          }),
        }
      }
      if (table === 'workspace_invitations') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => Promise.resolve({ data: [], error: null }),
            }),
          }),
        }
      }
      return { select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }
    })

    render(
      <WorkspaceProvider>
        <Probe />
      </WorkspaceProvider>
    )

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Failed to load member profiles:', 'profiles blocked')
    })
    expect(screen.getByTestId('member-count')).toHaveTextContent('2')
    expect(screen.getByTestId('member-names')).toHaveTextContent(
      'Workspace Member,Workspace Member'
    )
  })
})
