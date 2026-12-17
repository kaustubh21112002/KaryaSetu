import {
  BookOpen,
  CheckSquare,
  Code2,
  FolderKanban,
  LayoutDashboard,
  MessageSquare,
  Settings,
} from 'lucide-react'

export function isNavPathActive(pathname: string, to: string, end?: boolean): boolean {
  if (end) return pathname === to
  return pathname === to || pathname.startsWith(`${to}/`)
}

export const SIDEBAR_NAV_ITEMS = [
  { to: '/app', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/app/chat', label: 'Chat', icon: MessageSquare },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban },
  { to: '/app/knowledge', label: 'Knowledge', icon: BookOpen },
  { to: '/app/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/app/developer', label: 'Developer', icon: Code2 },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]
