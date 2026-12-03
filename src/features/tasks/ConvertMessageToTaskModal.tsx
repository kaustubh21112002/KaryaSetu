import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, CheckSquare, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

interface ProjectOption {
  id: string
  name: string
}

interface ConvertMessageToTaskModalProps {
  messageId: string
  messageContent: string
  onClose: () => void
  onSuccess: (taskId: string) => void
}

export function ConvertMessageToTaskModal({
  messageId,
  messageContent,
  onClose,
  onSuccess,
}: ConvertMessageToTaskModalProps) {
  const { isConfigured } = useAuth()
  const { activeWorkspace, members } = useWorkspace()

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [title, setTitle] = useState(messageContent.slice(0, 120))
  const [projectId, setProjectId] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High'>('Medium')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!supabase || !isConfigured || !activeWorkspace) return
    supabase
      .from('projects')
      .select('id, name')
      .eq('workspace_id', activeWorkspace.id)
      .then(({ data }) => {
        const list = (data ?? []) as ProjectOption[]
        setProjects(list)
        if (list.length > 0) setProjectId(list[0].id)
      })
  }, [activeWorkspace?.id, isConfigured])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!supabase || !isConfigured) {
      setError('Connect Supabase to convert messages into persisted tasks.')
      return
    }
    if (!projectId) {
      setError('Please select a target project in this workspace.')
      return
    }

    setSubmitting(true)
    const { data, error: rpcErr } = await supabase.rpc('convert_message_to_task', {
      p_message_id: messageId,
      p_project_id: projectId,
      p_title: title.trim(),
      p_assignee_id: assigneeId || null,
      p_due_date: dueDate || null,
      p_priority: priority,
    })
    setSubmitting(false)

    if (rpcErr) {
      setError(rpcErr.message)
      return
    }

    onSuccess(data as string)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-teal-600" />
            <h3 className="text-base font-semibold text-slate-900">Create Task from Message</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Task Title</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Project</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
              required
            >
              {projects.length === 0 ? (
                <option value="">No projects in workspace</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Assignee</label>
              <select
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
              <label className="text-xs font-medium text-slate-700">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Low' | 'Medium' | 'High')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Deadline</label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Task'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
