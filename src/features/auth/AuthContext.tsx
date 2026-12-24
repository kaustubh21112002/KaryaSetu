import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase, type DatabaseProfile } from '@/lib/supabase'

interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: DatabaseProfile | null
  loading: boolean
  isConfigured: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signInWithGoogle: () => Promise<{ error: string | null }>
  signUp: (fullName: string, email: string, password: string) => Promise<{ error: string | null; needsVerification: boolean }>
  signOut: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>
  updateProfileName: (fullName: string) => Promise<{ error: string | null }>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<DatabaseProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchOrCreateProfile = async (authUser: User) => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url, created_at, updated_at')
      .eq('id', authUser.id)
      .maybeSingle()

    if (!error && data) {
      setProfile(data as DatabaseProfile)
      return
    }

    // Fallback: create profile if trigger didn't run
    const fullName = (authUser.user_metadata?.full_name as string | undefined) ?? ''
    const { data: inserted } = await supabase
      .from('profiles')
      .upsert({
        id: authUser.id,
        email: authUser.email ?? '',
        full_name: fullName,
      })
      .select('id, full_name, avatar_url, created_at, updated_at')
      .maybeSingle()

    if (inserted) {
      setProfile(inserted as DatabaseProfile)
    }
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession)
      setUser(currentSession?.user ?? null)
      if (currentSession?.user) {
        fetchOrCreateProfile(currentSession.user).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      if (nextSession?.user) {
        fetchOrCreateProfile(nextSession.user)
      } else {
        setProfile(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.' }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return { error: error ? error.message : null }
  }

  const signInWithGoogle = async () => {
    if (!supabase) return { error: 'Supabase is not configured.' }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/app` },
    })
    return { error: error ? error.message : null }
  }

  const signUp = async (fullName: string, email: string, password: string) => {
    if (!supabase) {
      return {
        error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.',
        needsVerification: false,
      }
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${window.location.origin}/app`,
      },
    })
    if (error) {
      console.error('[KaryaSetu Auth] signUp failed:', {
        name: error.name,
        code: (error as { code?: string }).code ?? null,
        status: error.status ?? null,
        message: error.message,
      })
      return { error: error.message, needsVerification: false }
    }
    const needsVerification = Boolean(data.user && !data.session)
    return { error: null, needsVerification }
  }

  const signOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setSession(null)
    setProfile(null)
  }

  const sendPasswordReset = async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured.' }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    })
    return { error: error ? error.message : null }
  }

  const updateProfileName = async (fullName: string) => {
    const trimmed = fullName.trim()
    if (!trimmed) return { error: 'Display name cannot be empty.' }
    if (!supabase || !user) return { error: 'You must be signed in to update your profile.' }
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: trimmed })
      .eq('id', user.id)
      .select('id, full_name, avatar_url, created_at, updated_at')
      .single()
    if (error) return { error: error.message }
    if (data) setProfile(data as DatabaseProfile)
    return { error: null }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        signIn,
        signInWithGoogle,
        signUp,
        signOut,
        sendPasswordReset,
        updateProfileName,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
