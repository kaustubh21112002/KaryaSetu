import { useCallback, useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { DynamicIsland } from '@/components/layout/DynamicIsland'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { AppHeader } from '@/components/layout/AppHeader'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import { useWorkspaceCounts } from '@/features/workspaces/useWorkspaceCounts'
import { isMacPlatform } from '@/lib/platform'

const SIDEBAR_COLLAPSE_KEY = 'karyasetu_sidebar_collapsed'

export function AppShell() {
  const navigate = useNavigate()
  const { profile, isConfigured, signOut } = useAuth()
  const { activeWorkspace, workspaces, selectWorkspace, members } = useWorkspace()
  const { unreadMessagesCount } = useWorkspaceCounts()
  void unreadMessagesCount

  const rawName = profile?.full_name?.trim() || ''
  const displayName = rawName || 'Welcome'
  const initials =
    displayName
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || 'U'

  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [wsMenuOpen, setWsMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem('karyasetu_theme') !== 'light'
    } catch {
      return true
    }
  })

  const shortcutHint = isMacPlatform() ? '⌘K' : 'Ctrl K'

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    try {
      localStorage.setItem('karyasetu_theme', isDark ? 'dark' : 'light')
    } catch {
      // ignore storage errors
    }
  }, [isDark])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleToggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  const closeMobile = useCallback(() => setMobileOpen(false), [])

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <AppSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={closeMobile}
        activeWorkspace={activeWorkspace}
        workspaces={workspaces}
        memberCount={members.length}
        wsMenuOpen={wsMenuOpen}
        onToggleWsMenu={() => setWsMenuOpen((p) => !p)}
        onSelectWorkspace={(id) => {
          selectWorkspace(id)
          setWsMenuOpen(false)
        }}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <AppHeader
          shortcutHint={shortcutHint}
          isDark={isDark}
          isConfigured={isConfigured}
          displayName={displayName}
          initials={initials}
          notifOpen={notifOpen}
          profileOpen={profileOpen}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onToggleTheme={() => setIsDark((d) => !d)}
          onCreateTask={() => navigate('/app/tasks')}
          onToggleNotif={() => setNotifOpen((p) => !p)}
          onToggleProfile={() => setProfileOpen((p) => !p)}
          onNavigateSettings={() => {
            setProfileOpen(false)
            navigate('/app/settings')
          }}
          onSignOut={() => signOut()}
        />

        <div className="flex justify-center border-b border-slate-200/60 bg-white/80 py-1.5 backdrop-blur-xs dark:border-white/10 dark:bg-slate-900/80">
          <DynamicIsland
            workspaceName={activeWorkspace?.name ?? 'No workspace'}
            hasWorkspace={Boolean(activeWorkspace)}
            isConfigured={isConfigured}
          />
        </div>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        isConfigured={isConfigured}
        hasWorkspace={Boolean(activeWorkspace)}
        onToggleTheme={() => setIsDark((d) => !d)}
      />
    </div>
  )
}
