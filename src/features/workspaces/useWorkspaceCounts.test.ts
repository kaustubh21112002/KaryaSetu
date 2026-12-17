import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useWorkspaceCounts } from '@/features/workspaces/useWorkspaceCounts'

const mockAuth = {
  isConfigured: true,
}

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}))

describe('useWorkspaceCounts', () => {
  it('computes pendingTasksCount from tasks and returns 0 unreadMessagesCount when configured', () => {
    mockAuth.isConfigured = true
    const { result } = renderHook(() =>
      useWorkspaceCounts([
        { status: 'Todo' },
        { status: 'Done' },
      ])
    )
    expect(result.current.pendingTasksCount).toBe(1)
    expect(result.current.unreadMessagesCount).toBe(0)
  })
})
