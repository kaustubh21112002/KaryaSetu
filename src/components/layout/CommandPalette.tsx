import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { SIDEBAR_NAV_ITEMS } from '@/components/layout/navigation'

const RECENT_STORAGE_KEY = 'karyasetu_recent_commands'

interface PaletteItem {
  id: string
  label: string
  group: 'Actions' | 'Pages' | 'Recent' | 'Results'
  shortcut?: string
  disabled?: boolean
  badge?: string
  onSelect: () => void
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  isConfigured: boolean
  hasWorkspace: boolean
  onToggleTheme: () => void
}

function readRecentIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, 5) : []
  } catch {
    return []
  }
}

function writeRecentId(id: string) {
  try {
    const current = readRecentIds().filter((x) => x !== id)
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([id, ...current].slice(0, 5)))
  } catch {
    // ignore storage errors
  }
}

export function CommandPalette({
  open,
  onClose,
  isConfigured,
  hasWorkspace,
  onToggleTheme,
}: CommandPaletteProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const recentIds = useMemo(() => (open ? readRecentIds() : []), [open])

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement as HTMLElement | null
      requestAnimationFrame(() => inputRef.current?.focus())
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus()
      previousFocusRef.current = null
    }
  }, [open])

  const allActions: PaletteItem[] = useMemo(
    () => [
      {
        id: 'action:create-task',
        label: 'Create task',
        group: 'Actions',
        shortcut: 'C',
        onSelect: () => navigate('/app/tasks'),
      },
      {
        id: 'action:new-channel',
        label: 'New channel',
        group: 'Actions',
        onSelect: () => navigate('/app/chat'),
      },
      {
        id: 'action:toggle-theme',
        label: 'Toggle theme',
        group: 'Actions',
        shortcut: 'T',
        onSelect: onToggleTheme,
      },
      {
        id: 'action:export-dpdp',
        label: 'Export DPDP audit log',
        group: 'Actions',
        disabled: true,
        badge: 'Coming soon',
        onSelect: () => {},
      },
    ],
    [navigate, onToggleTheme]
  )

  const allPages: PaletteItem[] = useMemo(
    () =>
      SIDEBAR_NAV_ITEMS.slice(0, 5).map((p) => ({
        id: `page:${p.to}`,
        label: p.label,
        group: 'Pages' as const,
        onSelect: () => navigate(p.to),
      })),
    [navigate]
  )

  const q = query.trim().toLowerCase()

  const visibleItems: PaletteItem[] = useMemo(() => {
    if (!q) {
      const recentItems: PaletteItem[] = recentIds
        .map((id) => [...allActions, ...allPages].find((i) => i.id === id))
        .filter((x): x is PaletteItem => Boolean(x))
        .slice(0, 5)
        .map((i) => ({ ...i, group: 'Recent' as const }))
      return [...recentItems, ...allPages.slice(0, 5), ...allActions.slice(0, 5)]
    }
    return [...allActions, ...allPages].filter((item) => item.label.toLowerCase().includes(q)).slice(0, 10)
  }, [q, recentIds, allActions, allPages])

  const handleClose = useCallback(() => {
    setQuery('')
    setActiveIndex(0)
    onClose()
  }, [onClose])

  const runItem = useCallback(
    (item: PaletteItem) => {
      if (item.disabled) return
      writeRecentId(item.id)
      handleClose()
      item.onSelect()
    },
    [handleClose]
  )

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleClose()
        return
      }
      if (e.key === 'ArrowDown' && visibleItems.length > 0) {
        e.preventDefault()
        setActiveIndex((prev) => (prev + 1) % visibleItems.length)
        return
      }
      if (e.key === 'ArrowUp' && visibleItems.length > 0) {
        e.preventDefault()
        setActiveIndex((prev) => (prev - 1 + visibleItems.length) % visibleItems.length)
        return
      }
      if (e.key === 'Enter' && visibleItems[activeIndex]) {
        e.preventDefault()
        runItem(visibleItems[activeIndex])
        return
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
  }, [open, visibleItems, activeIndex, handleClose, runItem])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-20 backdrop-blur-xs motion-reduce:transition-none">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-palette-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900"
      >
        <h2 id="command-palette-title" className="sr-only">
          Command Palette
        </h2>
        <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-white/10">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            placeholder="Search tasks, documents, or projects..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <span className="hidden shrink-0 text-[11px] text-slate-400 sm:inline">Esc to close</span>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 text-sm">
          {visibleItems.length === 0 ? (
            <div className="space-y-2 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              <p>
                {isConfigured && !hasWorkspace
                  ? 'Nothing matches yet'
                  : `No results for "${query}"`}
              </p>
              {isConfigured && !hasWorkspace && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    navigate('/onboarding')
                  }}
                  className="rounded-md bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
                >
                  Create workspace
                </button>
              )}
            </div>
          ) : (
            <ul role="listbox" aria-label="Command palette results" className="space-y-1">
              {visibleItems.map((item, idx) => (
                <li
                  key={`${item.group}:${item.id}`}
                  role="option"
                  aria-selected={idx === activeIndex}
                  aria-disabled={item.disabled}
                  className="list-none"
                >
                  <button
                    type="button"
                    disabled={item.disabled}
                    onClick={() => runItem(item)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                      idx === activeIndex
                        ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                    } ${item.disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span>
                      <span className="mr-2 text-[10px] uppercase tracking-wider text-slate-400">
                        {item.group}
                      </span>
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">
                        {item.badge}
                      </span>
                    ) : item.shortcut ? (
                      <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800">
                        {item.shortcut}
                      </kbd>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
