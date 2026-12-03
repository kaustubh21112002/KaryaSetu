import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, FolderKanban, Loader2, Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import {
  createWorkspaceProject,
  fetchWorkspaceProjects,
  type WorkspaceProject,
} from '@/features/projects/projectTaskService'
import { DEMO_PROJECTS } from '@/data/mockData'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { EmptyState } from '@/components/shared/EmptyState'

export function ProjectsPage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace } = useWorkspace()

  const [projects, setProjects] = useState<WorkspaceProject[]>([])
  const [filter, setFilter] = useState<'All' | 'On Track' | 'At Risk'>('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [creating, setCreating] = useState(false)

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
          setError(null)
          setLoading(false)
        }
        return
      }

      if (!user || !activeWorkspace) {
        if (!cancelled) {
          setProjects([])
          setLoading(false)
        }
        return
      }

      setLoading(true)
      setError(null)
      const { data, error: fetchErr } = await fetchWorkspaceProjects(supabase, activeWorkspace.id)
      if (cancelled) return

      if (fetchErr) {
        setProjects([])
        setError(fetchErr)
      } else {
        setProjects(data)
      }
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeWorkspace?.id, user?.id, isConfigured])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !isConfigured || !activeWorkspace || !user) return
    setError(null)
    setCreating(true)
    const { data, error: createErr } = await createWorkspaceProject(supabase, {
      workspaceId: activeWorkspace.id,
      userId: user.id,
      name: newName,
      description: newDesc,
    })
    setCreating(false)

    if (createErr) {
      setError(createErr)
      return
    }
    if (data) {
      setProjects((prev) => [data, ...prev])
      setNewName('')
      setNewDesc('')
      setShowCreate(false)
    }
  }

  const filtered =
    filter === 'All' ? projects : projects.filter((p) => p.status === filter)

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Projects</h1>
          <p className="text-sm text-slate-500">Track delivery milestones across your workspace</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'On Track', 'At Risk'] as const).map((status) => (
            <Button
              key={status}
              variant={filter === status ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(status)}
            >
              {status}
            </Button>
          ))}
          {isConfigured && (
            <Button size="sm" variant="navy" onClick={() => setShowCreate((p) => !p)}>
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          )}
        </div>
      </div>

      {showCreate && (
        <Card className="p-4">
          <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Project name..."
              required
            />
            <Input
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description..."
            />
            <Button type="submit" disabled={creating} className="shrink-0">
              {creating ? 'Creating...' : 'Create'}
            </Button>
          </form>
        </Card>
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
          Loading projects...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create your first project to organize tasks and milestones.'
              : 'Try changing the status filter.'
          }
          actionLabel={projects.length === 0 && isConfigured ? 'New Project' : 'Reset Filter'}
          onAction={() => (projects.length === 0 && isConfigured ? setShowCreate(true) : setFilter('All'))}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <Card key={project.id} className="transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>{project.name}</CardTitle>
                  <Badge variant={project.status === 'At Risk' ? 'warning' : 'default'}>
                    {project.status}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2">
                  {project.description || 'No description'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-slate-600">
                    <span>Progress</span>
                    <span>{project.progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        project.status === 'At Risk' ? 'bg-amber-500' : 'bg-teal-600'
                      }`}
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>{project.dueDate ? `Due ${project.dueDate}` : 'No due date'}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
