export interface UserProfile {
  id: string
  name: string
  email: string
  role: string
  initials: string
  status: 'online' | 'away' | 'offline'
}

export interface Workspace {
  id: string
  name: string
  slug: string
  plan: 'Starter' | 'Growth' | 'Enterprise'
  memberCount: number
}

export interface Channel {
  id: string
  name: string
  description: string
  isPrivate: boolean
  unreadCount: number
}

export interface Message {
  id: string
  channelId: string
  senderName: string
  senderInitials: string
  senderRole: string
  content: string
  timestamp: string
  convertedTaskId?: string
}

export interface DocumentPage {
  id: string
  title: string
  category: string
  updatedAt: string
  updatedBy: string
  excerpt: string
  content: string
}

export interface Project {
  id: string
  name: string
  description: string
  status: 'On Track' | 'At Risk' | 'Completed'
  progress: number
  dueDate: string
  lead: string
  taskCount: number
}

export interface TaskItem {
  id: string
  title: string
  projectId: string
  projectName: string
  status: 'Todo' | 'In Progress' | 'Review' | 'Done'
  priority: 'Low' | 'Medium' | 'High'
  assignee: string
  dueDate: string
  sourceMessageId?: string
}

export interface ActivityItem {
  id: string
  actor: string
  action: string
  target: string
  timestamp: string
  type: 'message' | 'doc' | 'task' | 'project'
}
