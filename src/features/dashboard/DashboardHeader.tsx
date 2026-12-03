import { Link } from 'react-router-dom'
import { Bell, Calendar, Search } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

interface DashboardHeaderProps {
  userName: string
  workspaceName: string
  planName: string
  memberCount: number
}

export function DashboardHeader({
  userName,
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
            Good evening, {userName.split(' ')[0]}
          </h1>
          <Badge variant="default">Sample Data</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{workspaceName}</span>
          <span>·</span>
          <span>
            {planName} ({memberCount} members)
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            {today}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
          }}
        >
          <Search className="h-3.5 w-3.5 text-slate-500" />
          Search
        </Button>
        <Link to="/app/chat">
          <Button variant="outline" size="sm">
            <Bell className="h-3.5 w-3.5 text-slate-500" />
            7 Unread
          </Button>
        </Link>
        <Link to="/app/tasks">
          <Button size="sm">Next: Review Tasks</Button>
        </Link>
      </div>
    </div>
  )
}
