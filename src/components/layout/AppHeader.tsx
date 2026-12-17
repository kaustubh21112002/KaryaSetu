import { Bell, LogOut, Menu, Moon, Plus, Search, Settings, Sun } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'

interface AppHeaderProps {
  shortcutHint: string
  isDark: boolean
  isConfigured: boolean
  displayName: string
  initials: string
  notifOpen: boolean
  profileOpen: boolean
  onOpenMobile: () => void
  onOpenSearch: () => void
  onToggleTheme: () => void
  onCreateTask: () => void
  onToggleNotif: () => void
  onToggleProfile: () => void
  onNavigateSettings: () => void
  onSignOut: () => void
}

export function AppHeader({
  shortcutHint,
  isDark,
  isConfigured,
  displayName,
  initials,
  notifOpen,
  profileOpen,
  onOpenMobile,
  onOpenSearch,
  onToggleTheme,
  onCreateTask,
  onToggleNotif,
  onToggleProfile,
  onNavigateSettings,
  onSignOut,
}: AppHeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 lg:px-6 dark:border-white/10 dark:bg-slate-900">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex w-56 items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-sm text-slate-500 transition-colors hover:bg-slate-100 sm:w-72 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            Search workspace...
          </span>
          <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 shadow-xs dark:bg-slate-900">
            {shortcutHint}
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
        </Button>

        <Button size="sm" variant="outline" className="hidden sm:inline-flex" onClick={onCreateTask}>
          <Plus className="h-3.5 w-3.5 text-teal-600" />
          Create
        </Button>

        {!isConfigured && (
          <Badge variant="default" className="hidden sm:inline-flex">
            Demo Workspace
          </Badge>
        )}

        <div className="relative">
          <Button variant="ghost" size="icon" aria-label="Notifications" onClick={onToggleNotif}>
            <Bell className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          </Button>
          {notifOpen && (
            <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-white/10 dark:bg-slate-900">
              <p className="mb-2 text-xs font-semibold text-slate-900 dark:text-white">Notifications</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">No new notifications.</p>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={onToggleProfile}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white"
            aria-label="User profile menu"
          >
            {initials}
          </button>
          {profileOpen && (
            <div className="absolute right-0 z-30 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-slate-900">
              <p className="truncate px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                {displayName}
              </p>
              <button
                type="button"
                onClick={onNavigateSettings}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Settings className="h-3.5 w-3.5" />
                Settings
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
