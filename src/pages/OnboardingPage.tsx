import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Building2 } from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'

export function OnboardingPage() {
  const navigate = useNavigate()
  const { createWorkspace } = useWorkspace()
  const [workspaceName, setWorkspaceName] = useState('')
  const [teamSize, setTeamSize] = useState('11-50')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const { error: wsError } = await createWorkspace(workspaceName)
    setSubmitting(false)
    if (wsError) {
      setError(wsError)
      return
    }
    navigate('/app')
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="mb-8">
        <Logo />
      </div>
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Building2 className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Set up your workspace</CardTitle>
          <CardDescription>
            Create a shared home for your team&apos;s messages, documents, and projects.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="ws-name" className="text-sm font-medium text-slate-700">
                Workspace Name
              </label>
              <Input
                id="ws-name"
                required
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="e.g. BharatFin Technologies"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Team Size</label>
              <div className="grid grid-cols-3 gap-2">
                {['1-10', '11-50', '50+'].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setTeamSize(size)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      teamSize === size
                        ? 'border-teal-600 bg-teal-50 text-teal-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Creating workspace...' : 'Launch Workspace'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
