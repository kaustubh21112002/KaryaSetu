import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, CheckSquare, Loader2, Plus } from 'lucide-react'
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
import { DEMO_TASKS } from '@/data/mockData'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EmptyState } from '@/components/shared/EmptyState'

export function TasksPage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace } = useWorkspace()

  const [tasks, setTasks] = useState<WorkspaceTask[]>([])
  const [projects, setProjects] = useState<WorkspaceProject[]>([])
  const [statusFilter, setStatusFilter] = useState<'All' | WorkspaceTask['status']>('All')
  const [newTitle, setNewTitle] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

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

      const [taskRes, projRes] = await Promise.all([
        fetchWorkspaceTasks(supabase, activeWorkspace.id),
        fetchWorkspaceProjects(supabase, activeWorkspace.id),
      ])

      if (cancelled) return

      if (taskRes.error) {
        setTasks([])
        setError(taskRes.error)
      } else {
        setTasks(taskRes.data)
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

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    setError(null)

    if (!isConfigured || !supabase) {
      const demoItem: WorkspaceTask = {
        id: `tsk-${Date.now()}`,
        workspaceId: 'demo',
        projectId: 'prj-1',
        projectName: 'Merchant Dashboard v2',
        title: newTitle.trim(),
        status: 'Todo',
        priority: 'Medium',
        dueDate: null,
      }
      setTasks((prev) => [demoItem, ...prev])
      setNewTitle('')
      return
    }

    if (!activeWorkspace || !user) return
    setSubmitting(true)
    const { data, error: createErr } = await createWorkspaceTask(supabase, {
      workspaceId: activeWorkspace.id,
      userId: user.id,
      projectId: selectedProjectId,
      title: newTitle,
    })
    setSubmitting(false)

    if (createErr) {
      setError(createErr)
      return
    }
    if (data) {
      setTasks((prev) => [data, ...prev])
      setNewTitle('')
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
        </div>
      </div>

      {/* Quick Add Task */}
      <form onSubmit={handleAddTask} className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a new task..."
          aria-label="New task title"
          className="flex-1"
        />
        {isConfigured && (
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            aria-label="Select project"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
          >
            {projects.length === 0 ? (
              <option value="">Create a project first</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))
            )}
          </select>
        )}
        <Button type="submit" className="shrink-0" disabled={submitting}>
          <Plus className="h-4 w-4" />
          {submitting ? 'Adding...' : 'Add Task'}
        </Button>
      </form>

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
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden">
          {filtered.map((task) => (
            <div
              key={task.id}
              className="flex flex-col gap-2 p-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{task.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {task.projectName}
                  {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                </p>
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
    </div>
  )
}
