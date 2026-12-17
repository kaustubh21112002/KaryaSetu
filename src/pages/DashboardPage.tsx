import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Clock, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import { useWorkspaceCounts } from '@/features/workspaces/useWorkspaceCounts'
import {
  fetchWorkspaceProjects,
  fetchWorkspaceTasks,
  type WorkspaceProject,
  type WorkspaceTask,
} from '@/features/projects/projectTaskService'
import {
  fetchPendingApprovalsForReviewer,
  type TaskApprovalRecord,
} from '@/features/tasks/taskApprovalService'
import { TaskApprovalModal } from '@/features/tasks/TaskApprovalModal'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import {
  DEMO_ACTIVITY,
  DEMO_DOCS,
  DEMO_MESSAGES,
  DEMO_PROJECTS,
  DEMO_TASKS,
} from '@/data/mockData'
import { DashboardHeader } from '@/features/dashboard/DashboardHeader'
import { KpiGrid } from '@/features/dashboard/KpiGrid'
import { ProjectProgressCard } from '@/features/dashboard/ProjectProgressCard'
import { MyTasksCard } from '@/features/dashboard/MyTasksCard'
import { SecondaryFeeds } from '@/features/dashboard/SecondaryFeeds'

export function DashboardPage() {
  const navigate = useNavigate()
  const { user, profile, isConfigured } = useAuth()
  const { activeWorkspace, members } = useWorkspace()

  const [projects, setProjects] = useState<WorkspaceProject[]>([])
  const [tasks, setTasks] = useState<WorkspaceTask[]>([])
  const [pendingApprovals, setPendingApprovals] = useState<TaskApprovalRecord[]>([])
  const [approvalsError, setApprovalsError] = useState<string | null>(null)
  const [reviewingApproval, setReviewingApproval] = useState<TaskApprovalRecord | null>(null)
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
      setApprovalsError(null)
      setPendingApprovals([])

      const [projRes, taskRes, appRes] = await Promise.all([
        fetchWorkspaceProjects(supabase, activeWorkspace.id),
        fetchWorkspaceTasks(supabase, activeWorkspace.id),
        fetchPendingApprovalsForReviewer(supabase, activeWorkspace.id, user.id),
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

      if (appRes.error) {
        setApprovalsError(appRes.error)
        setPendingApprovals([])
      } else {
        setPendingApprovals(appRes.data)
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
  const { pendingTasksCount, unreadMessagesCount } = useWorkspaceCounts(tasks)

  const rawName = profile?.full_name?.trim() || ''
  const displayName = rawName ? rawName.split(/\s+/)[0] : 'Welcome'

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <DashboardHeader
        userName={displayName}
        hasName={Boolean(rawName)}
        hasWorkspace={Boolean(activeWorkspace)}
        isDemo={!isConfigured}
        unreadCount={unreadMessagesCount}
        pendingTasksCount={pendingTasksCount}
        workspaceName={activeWorkspace?.name ?? 'No workspace'}
        planName={activeWorkspace?.role ?? 'member'}
        memberCount={members.length}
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
            pendingTasks={pendingTasksCount}
            completedTasks={completedTasks.length}
            unreadMessages={unreadMessagesCount}
          />

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <MyTasksCard
                isDemo={!isConfigured}
                tasks={pendingTasks.map((t) => ({
                  ...t,
                  assignee: displayName,
                  dueDate: t.dueDate ?? 'No deadline',
                }))}
              />
            </div>
            <div className="lg:col-span-2">
              {projects.length === 0 ? (
                <Card className="p-6 text-center">
                  <p className="text-sm font-medium text-slate-700">No projects yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Create your first project to start tracking tasks and progress.
                  </p>
                  <div className="mt-4">
                    <Button size="sm" onClick={() => navigate('/app/projects')}>
                      Create your first project
                    </Button>
                  </div>
                </Card>
              ) : (
                <ProjectProgressCard
                  isDemo={!isConfigured}
                  projects={projects.map((p) => ({
                    ...p,
                    dueDate: p.dueDate ?? 'No deadline',
                    lead: displayName,
                    taskCount: 0,
                  }))}
                />
              )}
            </div>
          </div>

          {isConfigured && (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900">Pending Approvals</h2>
                </div>
                <span className="text-xs text-slate-500">{pendingApprovals.length} awaiting your review</span>
              </div>

              {approvalsError ? (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{approvalsError}</span>
                </div>
              ) : pendingApprovals.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No pending approvals assigned to you.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {pendingApprovals.map((approval) => {
                    const task = tasks.find((t) => t.id === approval.taskId)
                    const requester = members.find((m) => m.userId === approval.requestedBy)
                    return (
                      <li
                        key={approval.id}
                        className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {task?.title ?? 'Task'}
                          </p>
                          <p className="text-xs text-slate-500">
                            Requested by {requester?.fullName ?? approval.requestedBy.slice(0, 8)} ·{' '}
                            {new Date(approval.requestedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setReviewingApproval(approval)}
                        >
                          Review
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}

          {!isConfigured && (
            <SecondaryFeeds
              messages={DEMO_MESSAGES.slice(0, 3)}
              docs={DEMO_DOCS}
              activity={DEMO_ACTIVITY}
            />
          )}
        </>
      )}
      {reviewingApproval && activeWorkspace && user && (
        <TaskApprovalModal
          workspaceId={activeWorkspace.id}
          taskId={reviewingApproval.taskId}
          taskTitle={tasks.find((t) => t.id === reviewingApproval.taskId)?.title ?? 'Task'}
          currentUserId={user.id}
          currentUserRole={activeWorkspace.role}
          members={members}
          approvals={[reviewingApproval]}
          onClose={() => setReviewingApproval(null)}
          onUpdated={async () => {
            if (!supabase || !activeWorkspace || !user) return
            const res = await fetchPendingApprovalsForReviewer(
              supabase,
              activeWorkspace.id,
              user.id
            )
            if (!res.error) setPendingApprovals(res.data)
            setReviewingApproval(null)
          }}
        />
      )}
    </div>
  )
}
