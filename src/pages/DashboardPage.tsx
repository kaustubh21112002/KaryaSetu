import { useEffect, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import {
  fetchWorkspaceProjects,
  fetchWorkspaceTasks,
  type WorkspaceProject,
  type WorkspaceTask,
} from '@/features/projects/projectTaskService'
import {
  DEMO_ACTIVITY,
  DEMO_CHANNELS,
  DEMO_DOCS,
  DEMO_MESSAGES,
  DEMO_PROJECTS,
  DEMO_TASKS,
  DEMO_USER,
} from '@/data/mockData'
import { DashboardHeader } from '@/features/dashboard/DashboardHeader'
import { KpiGrid } from '@/features/dashboard/KpiGrid'
import { ProjectProgressCard } from '@/features/dashboard/ProjectProgressCard'
import { MyTasksCard } from '@/features/dashboard/MyTasksCard'
import { SecondaryFeeds } from '@/features/dashboard/SecondaryFeeds'

export function DashboardPage() {
  const { user, profile, isConfigured } = useAuth()
  const { activeWorkspace } = useWorkspace()

  const [projects, setProjects] = useState<WorkspaceProject[]>([])
  const [tasks, setTasks] = useState<WorkspaceTask[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!isConfigured || !supabase) {
        if (!cancelled) {
          setProjects(
            DEMO_PROJECTS.map((p) => ({
              id: p.id,
              workspaceId: 'demo',
              name: p.name,
              description: p.description,
              status: p.status,
              progress: p.progress,
              dueDate: p.dueDate,
            }))
          )
          setTasks(
            DEMO_TASKS.map((t) => ({
              id: t.id,
              workspaceId: 'demo',
              projectId: t.projectId,
              projectName: t.projectName,
              title: t.title,
              status: t.status,
              priority: t.priority,
              dueDate: t.dueDate,
            }))
          )
          setError(null)
          setLoading(false)
        }
        return
      }

      if (!user || !activeWorkspace) {
        if (!cancelled) {
          setProjects([])
          setTasks([])
          setLoading(false)
        }
        return
      }

      setLoading(true)
      setError(null)

      const [projRes, taskRes] = await Promise.all([
        fetchWorkspaceProjects(supabase, activeWorkspace.id),
        fetchWorkspaceTasks(supabase, activeWorkspace.id),
      ])

      if (cancelled) return

      if (projRes.error || taskRes.error) {
        setError(projRes.error || taskRes.error)
        setProjects([])
        setTasks([])
      } else {
        setProjects(projRes.data)
        setTasks(taskRes.data)
      }
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeWorkspace?.id, user?.id, isConfigured])

  const pendingTasks = tasks.filter((t) => t.status !== 'Done')
  const completedTasks = tasks.filter((t) => t.status === 'Done')
  const unreadMessages = isConfigured
    ? 0
    : DEMO_CHANNELS.reduce((sum, ch) => sum + ch.unreadCount, 0)

  const displayName = profile?.full_name || user?.email || DEMO_USER.name

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <DashboardHeader
        userName={displayName}
        workspaceName={activeWorkspace?.name ?? 'Workspace'}
        planName={activeWorkspace?.role ?? 'member'}
        memberCount={1}
      />

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
          Loading workspace overview...
        </div>
      ) : (
        <>
          <KpiGrid
            activeProjects={projects.length}
            pendingTasks={pendingTasks.length}
            completedTasks={completedTasks.length}
            unreadMessages={unreadMessages}
          />

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <MyTasksCard
                tasks={pendingTasks.map((t) => ({
                  ...t,
                  assignee: displayName,
                  dueDate: t.dueDate ?? 'No deadline',
                }))}
              />
            </div>
            <div className="lg:col-span-2">
              <ProjectProgressCard
                projects={projects.map((p) => ({
                  ...p,
                  dueDate: p.dueDate ?? 'No deadline',
                  lead: displayName,
                  taskCount: 0,
                }))}
              />
            </div>
          </div>

          {!isConfigured && (
            <SecondaryFeeds
              messages={DEMO_MESSAGES.slice(0, 3)}
              docs={DEMO_DOCS}
              activity={DEMO_ACTIVITY}
            />
          )}
        </>
      )}
    </div>
  )
}
