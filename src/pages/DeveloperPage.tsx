import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Check, Copy, KeyRound, Loader2, Plus, ShieldAlert } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import { canManageWorkspace } from '@/features/workspaces/workspacePermissions'
import {
  ALLOWED_API_SCOPES,
  createWorkspaceApiKey,
  fetchWorkspaceApiKeys,
  revokeWorkspaceApiKey,
  type ApiScope,
  type WorkspaceApiKey,
} from '@/features/developer/apiKeyService'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/shared/EmptyState'

export function DeveloperPage() {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace } = useWorkspace()

  const [keys, setKeys] = useState<WorkspaceApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [selectedScopes, setSelectedScopes] = useState<ApiScope[]>(['tasks:read'])
  const [submitting, setSubmitting] = useState(false)
  const [newPlaintextKey, setNewPlaintextKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [showPlaceholderModal, setShowPlaceholderModal] = useState(false)

  const isManager = canManageWorkspace(activeWorkspace?.role ?? null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!isConfigured || !supabase || !user || !activeWorkspace) {
        if (!cancelled) {
          setKeys([])
          setLoading(false)
        }
        return
      }

      setLoading(true)
      setError(null)
      const { data, error: fetchErr } = await fetchWorkspaceApiKeys(supabase, activeWorkspace.id)
      if (cancelled) return

      if (fetchErr) {
        setKeys([])
        setError(fetchErr)
      } else {
        setKeys(data)
      }
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeWorkspace?.id, user?.id, isConfigured])

  const toggleScope = (scope: ApiScope) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    )
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || !isConfigured || !activeWorkspace || !user) return
    setError(null)
    setNewPlaintextKey(null)
    setSubmitting(true)

    const { data, plaintextKey, error: createErr } = await createWorkspaceApiKey(supabase, {
      workspaceId: activeWorkspace.id,
      userId: user.id,
      role: activeWorkspace.role,
      name,
      scopes: selectedScopes,
    })
    setSubmitting(false)

    if (createErr) {
      setError(createErr)
      return
    }
    if (data && plaintextKey) {
      setKeys((prev) => [data, ...prev])
      setNewPlaintextKey(plaintextKey)
      setName('')
    }
  }

  const handleRevoke = async (keyId: string) => {
    if (!supabase || !activeWorkspace) return
    setError(null)
    const { error: revErr } = await revokeWorkspaceApiKey(supabase, {
      workspaceId: activeWorkspace.id,
      keyId,
      role: activeWorkspace.role,
    })
    if (revErr) {
      setError(revErr)
      return
    }
    setKeys((prev) =>
      prev.map((k) => (k.id === keyId ? { ...k, revokedAt: new Date().toISOString() } : k))
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Developer Portal (/v1 API)</h1>
          <p className="text-sm text-slate-500">
            Manage hashed API keys and permission scopes for {activeWorkspace?.name ?? 'your workspace'}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => setShowPlaceholderModal(true)}
        >
          Generate API Key
        </Button>
      </div>

      {showPlaceholderModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Generate API Key"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">Generate API Key</h2>
            <p className="mt-2 text-xs text-slate-600">
              {isManager
                ? 'API keys are not connected yet.'
                : 'Only workspace Owners and Admins can generate API keys.'}
            </p>
            <div className="mt-4 flex justify-end">
              <Button type="button" size="sm" onClick={() => setShowPlaceholderModal(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {!isConfigured && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>Connect Supabase to create and manage workspace API keys.</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {newPlaintextKey && (
        <Card className="border-teal-300 bg-teal-50/70">
          <CardHeader>
            <CardTitle className="text-teal-900">Copy your new API key now</CardTitle>
            <CardDescription className="text-teal-800">
              For security, this key is shown only once. Only its SHA-256 hash is stored.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-2">
            <code className="flex-1 rounded-lg bg-white px-3 py-2 text-xs font-mono text-slate-900 border border-teal-200">
              {newPlaintextKey}
            </code>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(newPlaintextKey)
                setCopied(true)
              }}
            >
              {copied ? <Check className="h-4 w-4 text-teal-600" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </CardContent>
        </Card>
      )}

      {isConfigured && isManager && (
        <Card>
          <CardHeader>
            <CardTitle>Create API Key</CardTitle>
            <CardDescription>Grant external ERP/CRM tools scoped access to this workspace</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Integration name (e.g. TallyPrime Sync)"
                  required
                  className="flex-1"
                />
                <Button type="submit" disabled={submitting}>
                  <Plus className="h-4 w-4" />
                  {submitting ? 'Generating...' : 'Generate Key'}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {ALLOWED_API_SCOPES.map((scope) => (
                  <label
                    key={scope}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedScopes.includes(scope)}
                      onChange={() => toggleScope(scope)}
                    />
                    <span>{scope}</span>
                  </label>
                ))}
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
          Loading API keys...
        </div>
      ) : keys.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="No API keys yet"
          description="Generate an API key above to connect external applications."
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {keys.map((k) => (
            <div key={k.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 text-sm">{k.name}</span>
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                    {k.keyPrefix}...
                  </code>
                  {k.revokedAt ? (
                    <Badge variant="danger">Revoked</Badge>
                  ) : (
                    <Badge variant="default">Active</Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">Scopes: {k.scopes.join(', ')}</p>
              </div>
              {!k.revokedAt && isManager && (
                <Button variant="outline" size="sm" onClick={() => handleRevoke(k.id)}>
                  Revoke
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
