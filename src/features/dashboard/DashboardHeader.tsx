import { Link } from 'react-router-dom'
import { Bell, Calendar } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

interface DashboardHeaderProps {
  userName: string
  hasName?: boolean
  hasWorkspace?: boolean
  isDemo?: boolean
  unreadCount?: number
  pendingTasksCount?: number
  workspaceName: string
  planName: string
  memberCount: number
}

export function DashboardHeader({
  userName,
  hasName = true,
  hasWorkspace = true,
  isDemo = false,
  unreadCount = 0,
  pendingTasksCount = 0,
  workspaceName,
  planName,
  memberCount,
}: DashboardHeaderProps) {
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {hasName ? `Good evening, ${userName.split(' ')[0]}` : 'Welcome'}
          </h1>
          {isDemo && <Badge variant="default">Sample Data</Badge>}
        </div>
        {!hasName && (
          <p className="text-xs text-slate-500">
            <Link to="/app/settings" className="font-medium text-teal-600 hover:underline">
              Set your name
            </Link>{' '}
            in Settings.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {hasWorkspace ? (
            <>
              <span className="font-semibold text-slate-700">{workspaceName}</span>
              <span>·</span>
              <span>
                {planName} ({memberCount} members)
              </span>
            </>
          ) : (
            <span className="font-semibold text-slate-700">No workspace</span>
          )}
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            {today}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link to="/app/chat">
          <Button variant="outline" size="sm">
            <Bell className="h-3.5 w-3.5 text-slate-500" />
            {unreadCount} Unread
          </Button>
        </Link>
        {pendingTasksCount > 0 && (
          <Link to="/app/tasks">
            <Button size="sm">Next: Review Tasks</Button>
          </Link>
        )}
      </div>
    </div>
  )
}
