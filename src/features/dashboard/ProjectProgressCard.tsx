import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import type { Project } from '@/types'

interface ProjectProgressCardProps {
  projects: Project[]
  isDemo?: boolean
}

export function ProjectProgressCard({ projects, isDemo = false }: ProjectProgressCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Project Progress</CardTitle>
          <CardDescription>
            Active delivery status{isDemo ? ' (Sample)' : ''}
          </CardDescription>
        </div>
        <Link
          to="/app/projects"
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
        >
          All projects <ArrowRight className="h-3 w-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-4">
        {projects.map((project) => (
          <div key={project.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium text-slate-900">{project.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant={project.status === 'At Risk' ? 'warning' : 'default'}>
                  {project.status}
                </Badge>
                <span className="w-9 text-right text-xs font-semibold text-slate-700">
                  {project.progress}%
                </span>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${
                  project.status === 'At Risk' ? 'bg-amber-500' : 'bg-teal-600'
                }`}
                style={{ width: `${project.progress}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Lead: {project.lead} · Due {project.dueDate}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
