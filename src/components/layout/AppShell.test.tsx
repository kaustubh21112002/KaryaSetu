import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { isNavPathActive } from '@/components/layout/navigation'
import { DEMO_CHANNELS } from '@/data/mockData'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => {
      const realNavigate = actual.useNavigate()
      return (to: string) => {
        mockNavigate(to)
        realNavigate(to)
      }
    },
  }
})

const mockAuth = {
  user: { id: 'u1', email: 'u@test.com' },
  profile: { id: 'u1', full_name: 'Kaustubh', avatar_url: null, updated_at: '' },
  isConfigured: true,
  signOut: vi.fn(),
}

const mockWorkspace = {
  activeWorkspace: { id: 'ws-1', name: 'Acme Ops', role: 'owner' },
  workspaces: [{ id: 'ws-1', name: 'Acme Ops', role: 'owner' }],
  members: [{ userId: 'u1', role: 'owner' }],
  selectWorkspace: vi.fn(),
}

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('@/features/workspaces/WorkspaceContext', () => ({
  useWorkspace: () => mockWorkspace,
}))

vi.mock('@/features/workspaces/useWorkspaceCounts', () => ({
  useWorkspaceCounts: () => ({ pendingTasksCount: 0, unreadMessagesCount: 0 }),
}))

function RouteTrigger() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate('/app/tasks')}>
      Go Tasks
    </button>
  )
}

function renderShell(initialEntry = '/app') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/app" element={<AppShell />}>
          <Route index element={<RouteTrigger />} />
          <Route path="tasks" element={<div>Tasks View</div>} />
          <Route path="chat" element={<div>Chat View</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

describe('AppShell, CommandPalette & AppSidebar', () => {
  let storageMap: Map<string, string>

  beforeEach(() => {
    storageMap = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => storageMap.set(k, String(v)),
      removeItem: (k: string) => storageMap.delete(k),
      clear: () => storageMap.clear(),
    })
    mockAuth.isConfigured = true
  })

  afterEach(() => {
    storageMap.clear()
    vi.unstubAllGlobals()
  })

  it('1. Ctrl+K opens a dialog with role="dialog"', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('2. Meta+K opens the same dialog (metaKey true)', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', metaKey: true })
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('3. ArrowDown moves aria-selected to the next option and Enter runs it', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const options = screen.getAllByRole('option')
    expect(options[0].getAttribute('aria-selected')).toBe('true')

    fireEvent.keyDown(window, { key: 'ArrowDown' })
    const updated = screen.getAllByRole('option')
    expect(updated[1].getAttribute('aria-selected')).toBe('true')
    expect(updated[1].textContent).toContain('Chat')

    fireEvent.keyDown(window, { key: 'Enter' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(mockNavigate).toHaveBeenCalledWith('/app/chat')
  })

  it('4. Escape closes the dialog and focus returns to the trigger button', () => {
    renderShell()
    const trigger = screen.getByRole('button', { name: /Search workspace/i })
    trigger.focus()
    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('5. Tab from the last focusable element returns to the first (focus trap)', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const dialog = screen.getByRole('dialog')
    const focusables = dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    last.focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
  })

  it('6. With isConfigured true, no demo channel or project names appear in results', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const input = screen.getByPlaceholderText('Search tasks, documents, or projects...')
    fireEvent.change(input, { target: { value: 'Tasks' } })
    expect(screen.getByRole('option', { name: /Tasks/i })).toBeTruthy()

    fireEvent.change(input, { target: { value: 'BharatFin' } })
    expect(screen.queryByRole('option')).toBeNull()
    expect(screen.getByText(/No results for "BharatFin"/i)).toBeTruthy()

    const demoChannelName = DEMO_CHANNELS[0].name
    fireEvent.change(input, { target: { value: demoChannelName } })
    expect(screen.queryByRole('option', { name: new RegExp(demoChannelName, 'i') })).toBeNull()
  })

  it('7. Sidebar collapse state survives unmount and remount', () => {
    const { unmount } = renderShell()
    const collapseBtn = screen.getByRole('button', { name: 'Collapse sidebar' })
    fireEvent.click(collapseBtn)
    expect(localStorage.getItem('karyasetu_sidebar_collapsed')).toBe('true')
    unmount()

    renderShell()
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeTruthy()
  })

  it('8. Mobile drawer closes after a route change', () => {
    renderShell()
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(screen.getByLabelText('Mobile navigation')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Go Tasks' }))
    expect(screen.queryByLabelText('Mobile navigation')).toBeNull()
  })

  it('9. isNavPathActive matches /app/tasks and /app/tasks/123 but not /app/tasks-archive', () => {
    expect(isNavPathActive('/app/tasks', '/app/tasks')).toBe(true)
    expect(isNavPathActive('/app/tasks/123', '/app/tasks')).toBe(true)
    expect(isNavPathActive('/app/tasks-archive', '/app/tasks')).toBe(false)
  })

  it('10. Arrow keys wrap at the ends', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const options = screen.getAllByRole('option')
    expect(options[0].getAttribute('aria-selected')).toBe('true')

    fireEvent.keyDown(window, { key: 'ArrowUp' })
    const afterUp = screen.getAllByRole('option')
    expect(afterUp[afterUp.length - 1].getAttribute('aria-selected')).toBe('true')

    fireEvent.keyDown(window, { key: 'ArrowDown' })
    const afterDown = screen.getAllByRole('option')
    expect(afterDown[0].getAttribute('aria-selected')).toBe('true')
  })

  it('11. Export DPDP audit log button is disabled and shows Coming soon', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const btn = screen.getByRole('button', { name: /Export DPDP audit log/i }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
    expect(btn.textContent).toContain('Coming soon')
  })

  it('12. Running an item saves it to Recent and shows it when reopened with empty query', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const tasksBtn = screen.getByRole('button', { name: /Pages\s*Tasks/i })
    fireEvent.click(tasksBtn)
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const recentHeading = screen.getByText('Recent')
    const groupContainer = recentHeading.closest('li')!
    expect(within(groupContainer).getByRole('button', { name: /Tasks/i })).toBeTruthy()
  })

  it('13. When localStorage.getItem throws, palette renders Pages without Recent', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('storage blocked')
      },
      setItem: () => {},
      removeItem: () => {},
      clear: () => {},
    })
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Pages\s*Home/i })).toBeTruthy()
    expect(screen.queryByText(/^Recent$/i)).toBeNull()
  })

  it('14. Typing in palette, pressing Escape, and reopening with Ctrl+K resets input to empty', () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const input1 = screen.getByPlaceholderText('Search tasks, documents, or projects...') as HTMLInputElement
    fireEvent.change(input1, { target: { value: 'Tasks' } })
    expect(input1.value).toBe('Tasks')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const input2 = screen.getByPlaceholderText('Search tasks, documents, or projects...') as HTMLInputElement
    expect(input2.value).toBe('')
  })
})
