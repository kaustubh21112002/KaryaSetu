import React, { createContext, useContext, useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

export interface MobileWorkspace {
  id: string
  name: string
  role: string
}

interface MobileAuthContextValue {
  user: User | null
  session: Session | null
  workspaces: MobileWorkspace[]
  activeWorkspace: MobileWorkspace | null
  loading: boolean
  selectWorkspace: (id: string) => void
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const MobileAuthContext = createContext<MobileAuthContextValue | undefined>(undefined)

export function MobileAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [workspaces, setWorkspaces] = useState<MobileWorkspace[]>([])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null

  const loadWorkspaces = async (userId: string) => {
    if (!supabase) return
    const { data } = await supabase
      .from('workspace_members')
      .select('role, workspaces ( id, name )')
      .eq('user_id', userId)

    if (data) {
      const mapped: MobileWorkspace[] = data
        .map((row: Record<string, unknown>) => {
          const ws = row.workspaces as Record<string, string> | null
          if (!ws) return null
          return { id: ws.id, name: ws.name, role: row.role as string }
        })
        .filter((x): x is MobileWorkspace => x !== null)
      setWorkspaces(mapped)
      if (mapped.length > 0) setActiveWorkspaceId((prev) => prev ?? mapped[0].id)
    }
  }

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setWorkspaces([{ id: 'demo-ws', name: 'BharatFin Technologies (Demo)', role: 'owner' }])
      setActiveWorkspaceId('demo-ws')
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) loadWorkspaces(s.user.id).finally(() => setLoading(false))
      else setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      if (nextSession?.user) loadWorkspaces(nextSession.user.id)
      else setWorkspaces([])
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured in .env' }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return { error: error ? error.message : null }
  }

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut()
    setUser(null)
    setSession(null)
    setWorkspaces([])
  }

  return (
    <MobileAuthContext.Provider
      value={{
        user,
        session,
        workspaces,
        activeWorkspace,
        loading,
        selectWorkspace: setActiveWorkspaceId,
        signIn,
        signOut,
      }}
    >
      {children}
    </MobileAuthContext.Provider>
  )
}

export function useMobileAuth() {
  const ctx = useContext(MobileAuthContext)
  if (!ctx) throw new Error('useMobileAuth must be used inside MobileAuthProvider')
  return ctx
}
