import { DEMO_CHANNELS } from '@/data/mockData'
import { useAuth } from '@/features/auth/AuthContext'

export function useWorkspaceCounts(tasks: { status: string }[] = []) {
  const { isConfigured } = useAuth()

  const pendingTasksCount = tasks.filter((t) => t.status !== 'Done').length
  const unreadMessagesCount = isConfigured
    ? 0
    : DEMO_CHANNELS.reduce((sum, ch) => sum + ch.unreadCount, 0)

  return {
    pendingTasksCount,
    unreadMessagesCount,
  }
}
