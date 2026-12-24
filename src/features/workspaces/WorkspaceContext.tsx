import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { DEMO_WORKSPACES } from '@/data/mockData'
import type { WorkspaceRole } from '@/features/workspaces/workspacePermissions'

export interface ManagedWorkspace {
  id: string
  name: string
  slug: string
  ownerId: string
  role: WorkspaceRole
}

export interface WorkspaceMemberRecord {
  id: string
  userId: string
  fullName: string
  email: string
  role: WorkspaceRole
}

export interface WorkspaceInvitationRecord {
  id: string
  email: string
  role: Exclude<WorkspaceRole, 'owner'>
  status: 'pending' | 'accepted' | 'revoked'
  token: string
}

interface WorkspaceContextValue {
  workspaces: ManagedWorkspace[]
  activeWorkspace: ManagedWorkspace | null
  members: WorkspaceMemberRecord[]
  invitations: WorkspaceInvitationRecord[]
  loading: boolean
  error: string | null
  selectWorkspace: (id: string) => void
  createWorkspace: (name: string) => Promise<{ error: string | null }>
  updateWorkspaceName: (name: string) => Promise<{ error: string | null }>
  inviteMember: (email: string, role: Exclude<WorkspaceRole, 'owner'>) => Promise<{ error: string | null }>
  acceptInvitation: (token: string) => Promise<{ error: string | null }>
  updateMemberRole: (memberId: string, role: Exclude<WorkspaceRole, 'owner'>) => Promise<{ error: string | null }>
  removeMember: (memberId: string) => Promise<{ error: string | null }>
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined)

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading, isConfigured } = useAuth()
  const [workspaces, setWorkspaces] = useState<ManagedWorkspace[]>([])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null)
  const [members, setMembers] = useState<WorkspaceMemberRecord[]>([])
  const [invitations, setInvitations] = useState<WorkspaceInvitationRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null

  const loadWorkspaces = async () => {
    if (!supabase || !isConfigured) {
      const fallback: ManagedWorkspace[] = DEMO_WORKSPACES.map((w, idx) => ({
        id: w.id,
        name: w.name,
        slug: w.slug,
        ownerId: 'usr-1',
        role: idx === 0 ? 'owner' : 'admin',
      }))
      setWorkspaces(fallback)
      setActiveWorkspaceId((prev) => prev ?? fallback[0]?.id ?? null)
      setLoading(false)
      return
    }

    if (!user) {
      setWorkspaces([])
      setActiveWorkspaceId(null)
      setLoading(false)
      return
    }

    if (authLoading) return

    setLoading(true)
    setError(null)
    const { data, error: fetchErr } = await supabase
      .from('workspace_members')
      .select('role, workspaces ( id, name, slug, owner_id )')
      .eq('user_id', user.id)

    if (fetchErr) {
      setError(fetchErr.message)
      setWorkspaces([])
      setActiveWorkspaceId(null)
      setLoading(false)
      return
    }

    if (data) {
      const mapped: ManagedWorkspace[] = data
        .map((row: Record<string, unknown>) => {
          const ws = row.workspaces as Record<string, string> | null
          if (!ws) return null
          return {
            id: ws.id,
            name: ws.name,
            slug: ws.slug,
            ownerId: ws.owner_id,
            role: row.role as WorkspaceRole,
          }
        })
        .filter((x): x is ManagedWorkspace => x !== null)

      setWorkspaces(mapped)
      setActiveWorkspaceId((prev) => (prev && mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id ?? null))
    }
    setLoading(false)
  }

  const loadWorkspaceDetails = async (wsId: string) => {
    if (!supabase || !user || !isConfigured) {
      setMembers([
        {
          id: 'mem-1',
          userId: user?.id ?? 'usr-1',
          fullName: user?.user_metadata?.full_name ?? 'Aarav Sharma',
          email: user?.email ?? 'aarav.sharma@karyasetu.demo',
          role: 'owner',
        },
      ])
      setInvitations([])
      return
    }

    const { data: memData, error: memError } = await supabase
      .from('workspace_members')
      .select('id, user_id, role')
      .eq('workspace_id', wsId)

    if (memError) {
      console.error('Failed to load workspace members:', memError.message)
    } else if (memData) {
      const userIds = memData.map((m: Record<string, unknown>) => m.user_id as string)
      const profileMap = new Map<string, { full_name?: string }>()

      if (userIds.length > 0) {
        const { data: profData, error: profError } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', userIds)

        if (profError) {
          console.error('Failed to load member profiles:', profError.message)
        } else if (profData) {
          for (const p of profData as Array<{ id: string; full_name?: string }>) {
            profileMap.set(p.id, p)
          }
        }
      }

      setMembers(
        memData.map((m: Record<string, unknown>) => {
          const prof = profileMap.get(m.user_id as string)
          return {
            id: m.id as string,
            userId: m.user_id as string,
            fullName: prof?.full_name || 'Workspace Member',
            email: '',
            role: m.role as WorkspaceRole,
          }
        })
      )
    }

    const { data: invData } = await supabase
      .from('workspace_invitations')
      .select('id, email, role, status, token')
      .eq('workspace_id', wsId)
      .eq('status', 'pending')

    if (invData) {
      setInvitations(invData as WorkspaceInvitationRecord[])
    }
  }

  useEffect(() => {
    loadWorkspaces()
  }, [user?.id, authLoading, isConfigured])

  useEffect(() => {
    if (activeWorkspace?.id) {
      loadWorkspaceDetails(activeWorkspace.id)
    }
  }, [activeWorkspace?.id])

  useEffect(() => {
    if (!supabase || !isConfigured || !user) return

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return
      void loadWorkspaces()
      if (activeWorkspace?.id) {
        void loadWorkspaceDetails(activeWorkspace.id)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [user?.id, isConfigured, activeWorkspace?.id])

  const selectWorkspace = (id: string) => {
    if (workspaces.some((w) => w.id === id)) {
      setActiveWorkspaceId(id)
    }
  }

  const createWorkspace = async (name: string) => {
    const clean = name.trim()
    if (clean.length < 2) return { error: 'Workspace name must be at least 2 characters.' }
    if (!supabase || !user) return { error: 'You must be signed in to create a workspace.' }

    const slug = `${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).slice(2, 6)}`
    const { data, error } = await supabase
      .from('workspaces')
      .insert({ name: clean, slug, owner_id: user.id })
      .select()
      .single()

    if (error) return { error: error.message }
    await loadWorkspaces()
    if (data?.id) setActiveWorkspaceId(data.id)
    return { error: null }
  }

  const updateWorkspaceName = async (name: string) => {
    if (!activeWorkspace) return { error: 'No active workspace.' }
    if (!supabase) return { error: 'Supabase is not configured.' }
    const { error } = await supabase
      .from('workspaces')
      .update({ name: name.trim() })
      .eq('id', activeWorkspace.id)
    if (error) return { error: error.message }
    await loadWorkspaces()
    return { error: null }
  }

  const inviteMember = async (email: string, role: Exclude<WorkspaceRole, 'owner'>) => {
    if (!activeWorkspace || !user) return { error: 'No active workspace.' }
    if (!supabase) return { error: 'Supabase is not configured.' }
    const { error } = await supabase.from('workspace_invitations').insert({
      workspace_id: activeWorkspace.id,
      email: email.trim().toLowerCase(),
      role,
      invited_by: user.id,
    })
    if (error) return { error: error.message }
    await loadWorkspaceDetails(activeWorkspace.id)
    return { error: null }
  }

  const acceptInvitation = async (token: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' }
    const { error } = await supabase.rpc('accept_workspace_invitation', { invite_token: token })
    if (error) return { error: error.message }
    await loadWorkspaces()
    return { error: null }
  }

  const updateMemberRole = async (memberId: string, role: Exclude<WorkspaceRole, 'owner'>) => {
    if (!activeWorkspace || !supabase) return { error: 'Unable to update role.' }
    const { error } = await supabase
      .from('workspace_members')
      .update({ role })
      .eq('id', memberId)
      .eq('workspace_id', activeWorkspace.id)
    if (error) return { error: error.message }
    await loadWorkspaceDetails(activeWorkspace.id)
    return { error: null }
  }

  const removeMember = async (memberId: string) => {
    if (!activeWorkspace || !supabase) return { error: 'Unable to remove member.' }
    const { error } = await supabase
      .from('workspace_members')
      .delete()
      .eq('id', memberId)
      .eq('workspace_id', activeWorkspace.id)
    if (error) return { error: error.message }
    await loadWorkspaceDetails(activeWorkspace.id)
    return { error: null }
  }

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        members,
        invitations,
        loading,
        error,
        selectWorkspace,
        createWorkspace,
        updateWorkspaceName,
        inviteMember,
        acceptInvitation,
        updateMemberRole,
        removeMember,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  )
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace must be used within a WorkspaceProvider')
  return ctx
}
