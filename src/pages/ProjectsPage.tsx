import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, FolderKanban, Loader2, Plus, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { StarterKitEmptyState } from '@/features/onboarding/StarterKitEmptyState'
import { useStarterKitAction } from '@/features/onboarding/useStarterKitAction'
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
  const { activeWorkspace, loading: wsLoading, error: wsError } = useWorkspace()

  const [projects, setProjects] = useState<WorkspaceProject[]>([])

  const reloadProjects = useCallback(async () => {
    if (!isConfigured || !supabase || !user || !activeWorkspace) return
    const { data, error: fetchErr } = await fetchWorkspaceProjects(supabase, activeWorkspace.id)
    if (!fetchErr) {
      setProjects(data)
    }
  }, [isConfigured, user, activeWorkspace])

  const { run: runStarterKit, applying: applyingStarterKit, error: starterKitError } =
    useStarterKitAction(reloadProjects)
  const [filter, setFilter] = useState<'All' | 'On Track' | 'At Risk'>('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCreate && !creating) {
        setShowCreate(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showCreate, creating])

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

  const openDialog = () => {
    setFormError(null)
    setSuccessMsg(null)
    setNewName('')
    setNewDesc('')
    setShowCreate(true)
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (creating) return
    setFormError(null)

    const cleanName = newName.trim()
    if (cleanName.length < 2) {
      setFormError('Project name must be at least 2 characters.')
      return
    }

    if (!supabase || !isConfigured) {
      setFormError('Supabase is not configured. Connect Supabase to create persisted projects.')
      return
    }
    if (!activeWorkspace || !user) {
      setFormError('You must be signed in with an active workspace to create a project.')
      return
    }

    setCreating(true)
    const { data, error: createErr } = await createWorkspaceProject(supabase, {
      workspaceId: activeWorkspace.id,
      userId: user.id,
      name: cleanName,
      description: newDesc,
    })
    setCreating(false)

    if (createErr) {
      setFormError(createErr)
      return
    }
    if (data) {
      setProjects((prev) => [data, ...prev])
      setNewName('')
      setNewDesc('')
      setShowCreate(false)
      setSuccessMsg(`Project "${data.name}" created.`)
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
          <Button size="sm" variant="navy" onClick={openDialog}>
            <Plus className="h-4 w-4" />
            New Project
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

      {(error || wsError) && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error || wsError}</span>
        </div>
      )}

      {isConfigured && user && !wsLoading && !activeWorkspace && !wsError && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>You do not have an active workspace yet. Create one to start managing projects.</span>
          <Link to="/onboarding">
            <Button size="sm">Create Workspace</Button>
          </Link>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
          Loading projects...
        </div>
      ) : filtered.length === 0 ? (
        projects.length === 0 && activeWorkspace && isConfigured ? (
          <StarterKitEmptyState
            onApply={runStarterKit}
            applying={applyingStarterKit}
            error={starterKitError}
          />
        ) : (
          <EmptyState
            icon={FolderKanban}
            title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
            description={
              projects.length === 0
                ? 'Create your first project to organize tasks and milestones.'
                : 'Try changing the status filter.'
            }
            actionLabel={projects.length === 0 ? 'New Project' : 'Reset Filter'}
            onAction={() => (projects.length === 0 ? openDialog() : setFilter('All'))}
          />
        )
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

      {/* New Project Dialog */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-project-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-project-title" className="text-base font-semibold text-slate-900">
                Create New Project
              </h2>
              <button
                type="button"
                onClick={() => !creating && setShowCreate(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} noValidate className="mt-4 space-y-4">
              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="project-name-input" className="text-xs font-medium text-slate-700">
                  Project Name *
                </label>
                <Input
                  id="project-name-input"
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Merchant Dashboard v2"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="project-desc-input" className="text-xs font-medium text-slate-700">
                  Description (optional)
                </label>
                <Input
                  id="project-desc-input"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Short summary of goals and deliverables..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={creating}
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Project'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
