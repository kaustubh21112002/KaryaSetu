import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, CheckSquare, LayoutGrid, List, Loader2, MessageSquare, Plus, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import {
  createWorkspaceTask,
  fetchWorkspaceProjects,
  fetchWorkspaceTasks,
  updateWorkspaceTaskStatus,
  type WorkspaceProject,
  type WorkspaceTask,
} from '@/features/projects/projectTaskService'
import {
  fetchWorkspaceApprovals,
  type TaskApprovalRecord,
} from '@/features/tasks/taskApprovalService'
import { TaskApprovalModal } from '@/features/tasks/TaskApprovalModal'
import { DEMO_TASKS } from '@/data/mockData'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EmptyState } from '@/components/shared/EmptyState'

export function TasksPage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace, members } = useWorkspace()

  const [tasks, setTasks] = useState<WorkspaceTask[]>([])
  const [projects, setProjects] = useState<WorkspaceProject[]>([])
  const [approvals, setApprovals] = useState<TaskApprovalRecord[]>([])
  const [approvalTask, setApprovalTask] = useState<WorkspaceTask | null>(null)
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list')
  const [statusFilter, setStatusFilter] = useState<'All' | WorkspaceTask['status']>('All')
  const [newTitle, setNewTitle] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [priority, setPriority] = useState<WorkspaceTask['priority']>('Medium')
  const [taskStatus, setTaskStatus] = useState<WorkspaceTask['status']>('Todo')
  const [dueDate, setDueDate] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCreateModal && !submitting) {
        setShowCreateModal(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showCreateModal, submitting])

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!isConfigured || !supabase) {
        if (!cancelled) {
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
          setTasks([])
          setProjects([])
          setLoading(false)
        }
        return
      }

      setLoading(true)
      setError(null)

      const [taskRes, projRes, appRes] = await Promise.all([
        fetchWorkspaceTasks(supabase, activeWorkspace.id),
        fetchWorkspaceProjects(supabase, activeWorkspace.id),
        fetchWorkspaceApprovals(supabase, activeWorkspace.id),
      ])

      if (cancelled) return

      if (taskRes.error) {
        setTasks([])
        setError(taskRes.error)
      } else {
        setTasks(taskRes.data)
      }

      if (!appRes.error) {
        setApprovals(appRes.data)
      }

      if (!projRes.error) {
        setProjects(projRes.data)
        setSelectedProjectId((prev) =>
          prev && projRes.data.some((p) => p.id === prev) ? prev : projRes.data[0]?.id ?? ''
        )
      }

      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeWorkspace?.id, user?.id, isConfigured])

  const openCreateModal = () => {
    setFormError(null)
    setSuccessMsg(null)
    setNewTitle('')
    setAssigneeId('')
    setPriority('Medium')
    setTaskStatus('Todo')
    setDueDate('')
    setShowCreateModal(true)
  }

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setFormError(null)
    setError(null)

    if (!newTitle.trim()) {
      setFormError('Task title is required.')
      return
    }

    if (!isConfigured || !supabase) {
      setFormError('Supabase is not configured. Connect Supabase to create persisted tasks.')
      return
    }

    if (!activeWorkspace || !user) {
      setFormError('You must be signed in with an active workspace to create a task.')
      return
    }
    if (!selectedProjectId) {
      setFormError('Please select a project first.')
      return
    }

    setSubmitting(true)
    const { data, error: createErr } = await createWorkspaceTask(supabase, {
      workspaceId: activeWorkspace.id,
      userId: user.id,
      projectId: selectedProjectId,
      title: newTitle,
      priority,
      status: taskStatus,
      assigneeId: assigneeId || null,
      dueDate: dueDate || null,
    })
    setSubmitting(false)

    if (createErr) {
      setFormError(createErr)
      return
    }
    if (data) {
      setTasks((prev) => [data, ...prev])
      setNewTitle('')
      setShowCreateModal(false)
      setSuccessMsg(`Task "${data.title}" created.`)
    }
  }

  const handleStatusChange = async (taskId: string, nextStatus: WorkspaceTask['status']) => {
    if (!isConfigured || !supabase || !activeWorkspace) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)))
      return
    }
    const { error: updErr } = await updateWorkspaceTaskStatus(supabase, {
      workspaceId: activeWorkspace.id,
      taskId,
      status: nextStatus,
    })
    if (updErr) {
      setError(updErr)
      return
    }
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)))
  }

  const filtered =
    statusFilter === 'All' ? tasks : tasks.filter((t) => t.status === statusFilter)

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Tasks</h1>
          <p className="text-sm text-slate-500">Manage and track action items across projects</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-2 flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-md px-2 py-1 text-xs font-medium ${
                viewMode === 'list' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
              aria-label="List view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`rounded-md px-2 py-1 text-xs font-medium ${
                viewMode === 'board' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
              aria-label="Board view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
          {(['All', 'Todo', 'In Progress', 'Review', 'Done'] as const).map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </Button>
          ))}
          <Button size="sm" variant="navy" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center justify-between rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
            {successMsg}
          </span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-teal-600 hover:text-teal-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
          Loading tasks...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks in this view"
          description="Create a new task above or switch to another status filter."
          actionLabel="Show All Tasks"
          onAction={() => setStatusFilter('All')}
        />
      ) : viewMode === 'board' ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {(['Todo', 'In Progress', 'Review', 'Done'] as const).map((colStatus) => {
            const colTasks = tasks.filter((t) => t.status === colStatus)
            return (
              <div key={colStatus} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-700 uppercase">{colStatus}</span>
                  <Badge variant="secondary">{colTasks.length}</Badge>
                </div>
                {colTasks.map((task) => (
                  <Card key={task.id} className="p-3 space-y-2">
                    <p className="text-sm font-medium text-slate-900">{task.title}</p>
                    <div className="flex items-center justify-between gap-2">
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
                      <select
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(task.id, e.target.value as WorkspaceTask['status'])
                        }
                        aria-label={`Board status for ${task.title}`}
                        className="h-6 rounded border border-slate-200 bg-white px-1.5 text-[11px] text-slate-700"
                      >
                        <option value="Todo">Todo</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Review">Review</option>
                        <option value="Done">Done</option>
                      </select>
                    </div>
                  </Card>
                ))}
              </div>
            )
          })}
        </div>
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {filtered.map((task) => (
            <div
              key={task.id}
              className="flex flex-col gap-2 p-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{task.title}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>
                    {task.projectName}
                    {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                  </span>
                  {task.linkedMessageId && (
                    <Link
                      to={`/app/chat?message=${task.linkedMessageId}`}
                      className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      <MessageSquare className="h-3 w-3" />
                      From Message
                    </Link>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(() => {
                  const latest = approvals.find((a) => a.taskId === task.id)
                  return latest ? (
                    <Badge
                      variant={
                        latest.status === 'Approved'
                          ? 'blue'
                          : latest.status === 'Rejected'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {latest.status}
                    </Badge>
                  ) : null
                })()}
                {isConfigured && supabase && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setApprovalTask(task)}
                  >
                    Approval
                  </Button>
                )}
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
                <select
                  value={task.status}
                  onChange={(e) =>
                    handleStatusChange(task.id, e.target.value as WorkspaceTask['status'])
                  }
                  aria-label={`Status for ${task.title}`}
                  className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                >
                  <option value="Todo">Todo</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Review">Review</option>
                  <option value="Done">Done</option>
                </select>
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* New Task Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-task-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-task-title" className="text-base font-semibold text-slate-900">
                Create New Task
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setShowCreateModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddTask} noValidate className="mt-4 space-y-4">
              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="task-title-input" className="text-xs font-medium text-slate-700">
                  Task Title *
                </label>
                <Input
                  id="task-title-input"
                  autoFocus
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Finalize GST export schema"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="task-project-select" className="text-xs font-medium text-slate-700">
                  Project *
                </label>
                {projects.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                    No projects found in this workspace.{' '}
                    <Link to="/app/projects" className="font-semibold underline">
                      Create a project first
                    </Link>
                    .
                  </div>
                ) : (
                  <select
                    id="task-project-select"
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="task-assignee-select" className="text-xs font-medium text-slate-700">
                    Assignee
                  </label>
                  <select
                    id="task-assignee-select"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="task-priority-select" className="text-xs font-medium text-slate-700">
                    Priority
                  </label>
                  <select
                    id="task-priority-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as WorkspaceTask['priority'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="task-status-select" className="text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    id="task-status-select"
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value as WorkspaceTask['status'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
                  >
                    <option value="Todo">Todo</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Review">Review</option>
                    <option value="Done">Done</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="task-due-input" className="text-xs font-medium text-slate-700">
                    Due Date
                  </label>
                  <Input
                    id="task-due-input"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting || projects.length === 0}>
                  {submitting ? 'Creating...' : 'Create Task'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {approvalTask && activeWorkspace && user && (
        <TaskApprovalModal
          workspaceId={activeWorkspace.id}
          taskId={approvalTask.id}
          taskTitle={approvalTask.title}
          currentUserId={user.id}
          currentUserRole={activeWorkspace.role}
          members={members}
          approvals={approvals.filter((a) => a.taskId === approvalTask.id)}
          onClose={() => setApprovalTask(null)}
          onUpdated={async () => {
            if (!supabase || !activeWorkspace) return
            const res = await fetchWorkspaceApprovals(supabase, activeWorkspace.id)
            if (!res.error) setApprovals(res.data)
          }}
        />
      )}
    </div>
  )
}
