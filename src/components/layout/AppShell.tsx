import { useState, useEffect } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  CheckSquare,
  ChevronDown,
  FolderKanban,
  Home,
  KeyRound,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { DynamicIsland } from '@/components/layout/DynamicIsland'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { DEMO_DOCS, DEMO_PROJECTS, DEMO_TASKS, DEMO_USER, DEMO_WORKSPACES } from '@/data/mockData'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { label: 'Home', to: '/app', icon: Home, end: true },
  { label: 'Chat', to: '/app/chat', icon: MessageSquare },
  { label: 'Projects', to: '/app/projects', icon: FolderKanban },
  { label: 'Knowledge', to: '/app/knowledge', icon: BookOpen },
  { label: 'Tasks', to: '/app/tasks', icon: CheckSquare },
  { label: 'Developer', to: '/app/developer', icon: KeyRound },
  { label: 'Settings', to: '/app/settings', icon: Settings },
]

export function AppShell() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activeWorkspace, setActiveWorkspace] = useState(DEMO_WORKSPACES[0])
  const [wsMenuOpen, setWsMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setWsMenuOpen(false)
        setNotifOpen(false)
        setProfileOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const q = searchQuery.trim().toLowerCase()
  const matchedTasks = q ? DEMO_TASKS.filter((t) => t.title.toLowerCase().includes(q)) : []
  const matchedDocs = q ? DEMO_DOCS.filter((d) => d.title.toLowerCase().includes(q)) : []
  const matchedProjects = q ? DEMO_PROJECTS.filter((p) => p.name.toLowerCase().includes(q)) : []

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
      {/* Logo */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-100">
        <NavLink to="/app" className="focus:outline-none" onClick={() => setMobileOpen(false)}>
          <Logo />
        </NavLink>
        <button
          type="button"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Workspace Selector */}
      <div className="relative px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => setWsMenuOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left text-sm transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{activeWorkspace.name}</p>
            <p className="text-xs text-slate-500">
              {activeWorkspace.plan} · {activeWorkspace.memberCount} members
            </p>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        </button>

        {wsMenuOpen && (
          <div className="absolute left-3 right-3 top-full z-30 mt-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
            {DEMO_WORKSPACES.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  setActiveWorkspace(ws)
                  setWsMenuOpen(false)
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                  ws.id === activeWorkspace.id
                    ? 'bg-teal-50 text-teal-800 font-medium'
                    : 'text-slate-700 hover:bg-slate-50'
                )}
              >
                <span className="truncate">{ws.name}</span>
                <Badge variant="secondary" className="text-[10px]">
                  {ws.plan}
                </Badge>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600',
                  isActive
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}

        <button
          type="button"
          onClick={() => {
            setSearchOpen(true)
            setMobileOpen(false)
          }}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <span className="flex items-center gap-3">
            <Search className="h-4 w-4 shrink-0" />
            <span>Search</span>
          </span>
          <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
            ⌘K
          </kbd>
        </button>
      </nav>

      {/* User profile at bottom */}
      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-3 rounded-lg p-2 hover:bg-slate-50">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            {DEMO_USER.initials}
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal-500" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{DEMO_USER.name}</p>
            <p className="truncate text-xs text-slate-500">{DEMO_USER.role}</p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Desktop Workspace Rail + Collapsible Sidebar */}
      <div className="hidden lg:flex shrink-0">
        {/* Far-left Workspace Rail */}
        <div className="flex w-14 flex-col items-center justify-between border-r border-slate-200/80 bg-slate-900 py-3 text-slate-300">
          <div className="flex flex-col items-center gap-3">
            <NavLink
              to="/app"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white font-bold text-sm shadow-xs"
              title="KaryaSetu Home"
            >
              KS
            </NavLink>
            {NAV_ITEMS.slice(0, 5).map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={item.label}
                  className={({ isActive }) =>
                    cn(
                      'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                      isActive ? 'bg-slate-800 text-teal-400' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                </NavLink>
              )
            })}
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((p) => !p)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Collapsible Navigation Sidebar */}
        {!sidebarCollapsed && <aside className="w-56 shrink-0">{SidebarContent}</aside>}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw]">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Navigation */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex w-56 items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm text-slate-500 transition-colors hover:bg-slate-100 sm:w-72"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 text-slate-400" />
                <span className="truncate">Search workspace...</span>
              </span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:inline">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="hidden sm:inline-flex"
              onClick={() => navigate('/app/tasks')}
            >
              <Plus className="h-3.5 w-3.5 text-teal-600" />
              Create
            </Button>
            <Badge variant="default" className="hidden sm:inline-flex">
              Demo Workspace
            </Badge>

            {/* Notifications */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((p) => !p)
                  setProfileOpen(false)
                }}
              >
                <Bell className="h-4 w-4 text-slate-600" />
              </Button>
              {notifOpen && (
                <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                  <p className="text-xs font-semibold text-slate-900">Notifications</p>
                  <div className="mt-2 space-y-2 text-xs text-slate-600">
                    <div className="rounded-lg bg-slate-50 p-2">
                      Ananya mentioned you in <span className="font-medium">#product-launch-q4</span>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      Task <span className="font-medium">Verify GST invoice export</span> is due soon
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((p) => !p)
                  setNotifOpen(false)
                }}
                className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                aria-label="Profile menu"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                  {DEMO_USER.initials}
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 z-30 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false)
                      navigate('/app/settings')
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="h-4 w-4" />
                    Workspace Settings
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileOpen(false)
                      await signOut()
                      navigate('/login')
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {!isOnline && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"
            >
              You appear to be offline. Changes may not save until your connection is restored.
            </div>
          )}
          <div className="mb-3">
            <DynamicIsland workspaceName={activeWorkspace.name} />
          </div>
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      {/* Universal Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-20 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks, documents, or projects..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-3 text-sm">
              {!q ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Type to search across {activeWorkspace.name}
                </p>
              ) : matchedTasks.length + matchedDocs.length + matchedProjects.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No results found for "{searchQuery}"
                </p>
              ) : (
                <div className="space-y-3">
                  {matchedTasks.length > 0 && (
                    <div>
                      <p className="mb-1 px-2 text-xs font-semibold text-slate-400 uppercase">Tasks</p>
                      {matchedTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            navigate('/app/tasks')
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <span className="text-slate-800">{t.title}</span>
                          <Badge variant="secondary">{t.status}</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                  {matchedDocs.length > 0 && (
                    <div>
                      <p className="mb-1 px-2 text-xs font-semibold text-slate-400 uppercase">Knowledge</p>
                      {matchedDocs.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            navigate('/app/knowledge')
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <span className="text-slate-800">{d.title}</span>
                          <Badge variant="blue">{d.category}</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                  {matchedProjects.length > 0 && (
                    <div>
                      <p className="mb-1 px-2 text-xs font-semibold text-slate-400 uppercase">Projects</p>
                      {matchedProjects.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            navigate('/app/projects')
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <span className="text-slate-800">{p.name}</span>
                          <Badge>{p.progress}%</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
