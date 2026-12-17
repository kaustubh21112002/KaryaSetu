import { Link } from 'react-router-dom'
import { ArrowRight, Clock } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import type { TaskItem } from '@/types'

interface MyTasksCardProps {
  tasks: TaskItem[]
  isDemo?: boolean
}

export function MyTasksCard({ tasks, isDemo = false }: MyTasksCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Tasks Requiring Attention</CardTitle>
          <CardDescription>
            Prioritized by deadline and urgency{isDemo ? ' (Sample)' : ''}
          </CardDescription>
        </div>
        <Link
          to="/app/tasks"
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
        >
          Manage tasks <ArrowRight className="h-3 w-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {tasks.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm font-medium text-slate-700">No tasks need your attention</p>
            <Link
              to="/app/tasks"
              className="mt-3 inline-flex items-center rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
            >
              Go to tasks
            </Link>
          </div>
        ) : (
          tasks.map((task) => (
          <div
            key={task.id}
            className="flex flex-col gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{task.projectName}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-slate-400" />
                  Due {task.dueDate}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge
                variant={
                  task.priority === 'High'
                    ? 'danger'
                    : task.priority === 'Medium'
                    ? 'warning'
                    : 'secondary'
                }
              >
                {task.priority}
              </Badge>
              <Badge variant="blue">{task.status}</Badge>
            </div>
          </div>
        ))
        )}
      </CardContent>
    </Card>
  )
}
