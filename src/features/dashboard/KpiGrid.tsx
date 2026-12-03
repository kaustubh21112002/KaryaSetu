import { CheckCircle2, CheckSquare, FolderKanban, MessageSquare } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'

interface KpiGridProps {
  activeProjects: number
  pendingTasks: number
  completedTasks: number
  unreadMessages: number
}

export function KpiGrid({
  activeProjects,
  pendingTasks,
  completedTasks,
  unreadMessages,
}: KpiGridProps) {
  const items = [
    {
      label: 'Active Projects',
      value: activeProjects,
      unit: 'projects',
      icon: FolderKanban,
      accent: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'My Pending Tasks',
      value: pendingTasks,
      unit: 'open items',
      icon: CheckSquare,
      accent: 'text-teal-700 bg-teal-50',
    },
    {
      label: 'Completed Tasks',
      value: completedTasks,
      unit: 'done',
      icon: CheckCircle2,
      accent: 'text-slate-700 bg-slate-100',
    },
    {
      label: 'Unread Messages',
      value: unreadMessages,
      unit: 'across channels',
      icon: MessageSquare,
      accent: 'text-teal-700 bg-teal-50',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <Card key={item.label}>
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{item.label}</span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">{item.value}</span>
                <span className="text-xs text-slate-400">{item.unit}</span>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
