import { useCallback, useState } from 'react'
import { useAuth } from '@/features/auth/AuthContext'
import { applyStarterKit } from '@/features/onboarding/applyStarterKit'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import { supabase } from '@/lib/supabase'

export function useStarterKitAction(onSuccess: () => void): {
  run: () => Promise<void>
  applying: boolean
  error: string | null
} {
  const { user, isConfigured } = useAuth()
  const { activeWorkspace } = useWorkspace()
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async () => {
    if (!isConfigured || !supabase || !user || !activeWorkspace) {
      setError('Connect Supabase and sign in to load the starter kit.')
      return
    }
    setApplying(true)
    setError(null)
    try {
      await applyStarterKit(activeWorkspace.id, user.id, supabase)
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Starter kit failed.')
    } finally {
      setApplying(false)
    }
  }, [isConfigured, user, activeWorkspace, onSuccess])

  return { run, applying, error }
}
