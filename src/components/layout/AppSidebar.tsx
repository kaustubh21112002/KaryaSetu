import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Check,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { isNavPathActive, SIDEBAR_NAV_ITEMS } from '@/components/layout/navigation'
import { cn } from '@/lib/utils'

interface WorkspaceSummary {
  id: string
  name: string
  role: string
}

interface AppSidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
  activeWorkspace: WorkspaceSummary | null
  workspaces: WorkspaceSummary[]
  memberCount: number
  wsMenuOpen: boolean
  onToggleWsMenu: () => void
  onSelectWorkspace: (id: string) => void
  onOpenSearch: () => void
}

export function AppSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  activeWorkspace,
  workspaces,
  memberCount,
  wsMenuOpen,
  onToggleWsMenu,
  onSelectWorkspace,
  onOpenSearch,
}: AppSidebarProps) {
  const location = useLocation()
  const drawerRef = useRef<HTMLElement>(null)

  // Close mobile drawer on route change
  useEffect(() => {
    onCloseMobile()
  }, [location.pathname, onCloseMobile])

  // Close mobile drawer on Escape and trap focus while open
  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile()
        return
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled])'
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, onCloseMobile])

  const renderSidebarBody = (isMobile: boolean) => (
    <div className="flex h-full flex-col border-r border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900">
      <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-4 dark:border-white/10">
        {(!collapsed || isMobile) && (
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <Logo />
          </Link>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:inline-flex dark:hover:bg-slate-800"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {(!collapsed || isMobile) && (
        <div className="relative border-b border-slate-200/80 p-3 dark:border-white/10">
          {activeWorkspace ? (
            <>
              <button
                type="button"
                onClick={onToggleWsMenu}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left text-sm transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-slate-800/60 dark:hover:bg-slate-800"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-white">
                    {activeWorkspace.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeWorkspace.role} · {memberCount} members
                  </p>
                </div>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
              {wsMenuOpen && (
                <div className="absolute left-3 right-3 z-30 mt-1.5 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-slate-900">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => onSelectWorkspace(ws.id)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs transition-colors',
                        ws.id === activeWorkspace.id
                          ? 'bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                      )}
                    >
                      <span className="truncate">{ws.name}</span>
                      {ws.id === activeWorkspace.id && <Check className="h-3.5 w-3.5 text-teal-600" />}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs dark:border-white/10 dark:bg-slate-800/60">
              <p className="font-semibold text-slate-900 dark:text-white">No workspace</p>
              <Link
                to="/onboarding"
                className="mt-1 inline-block font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                Create workspace
              </Link>
            </div>
          )}
        </div>
      )}

      <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
        {SIDEBAR_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = isNavPathActive(location.pathname, item.to, item.end)
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-label={item.label}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                collapsed && !isMobile && 'justify-center px-2'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span>{item.label}</span>}
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => {
            if (isMobile) onCloseMobile()
            onOpenSearch()
          }}
          aria-label="Search"
          title={collapsed && !isMobile ? 'Search' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
            collapsed && !isMobile && 'justify-center px-2'
          )}
        >
          <Search className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Search</span>}
        </button>
      </nav>
    </div>
  )

  return (
    <>
      <aside
        className={cn(
          'hidden shrink-0 transition-all duration-200 md:block',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside ref={drawerRef} className="relative z-50 w-64 max-w-[80vw]" aria-label="Mobile navigation">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  )
}
