import type {
  ActivityItem,
  Channel,
  DocumentPage,
  Message,
  Project,
  TaskItem,
  UserProfile,
  Workspace,
} from '@/types'

export const DEMO_USER: UserProfile = {
  id: 'usr-1',
  name: 'Aarav Sharma',
  email: 'aarav.sharma@karyasetu.demo',
  role: 'Product Lead',
  initials: 'AS',
  status: 'online',
}

export const DEMO_WORKSPACES: Workspace[] = [
  {
    id: 'ws-1',
    name: 'BharatFin Technologies',
    slug: 'bharatfin-tech',
    plan: 'Enterprise',
    memberCount: 42,
  },
  {
    id: 'ws-2',
    name: 'KaryaSetu Design Lab',
    slug: 'karyasetu-design',
    plan: 'Growth',
    memberCount: 14,
  },
]

export const DEMO_CHANNELS: Channel[] = [
  {
    id: 'ch-general',
    name: 'general',
    description: 'Company-wide announcements and daily syncs',
    isPrivate: false,
    unreadCount: 2,
  },
  {
    id: 'ch-product',
    name: 'product-launch-q4',
    description: 'Q4 UPI & Merchant Dashboard release coordination',
    isPrivate: false,
    unreadCount: 5,
  },
  {
    id: 'ch-engineering',
    name: 'eng-platform',
    description: 'Architecture, APIs, and infrastructure updates',
    isPrivate: false,
    unreadCount: 0,
  },
  {
    id: 'ch-leadership',
    name: 'leadership-sync',
    description: 'Private leadership planning channel',
    isPrivate: true,
    unreadCount: 0,
  },
]

export const DEMO_MESSAGES: Message[] = [
  {
    id: 'msg-1',
    channelId: 'ch-general',
    senderName: 'Priya Nair',
    senderInitials: 'PN',
    senderRole: 'Engineering Manager',
    content: 'Good morning team! The staging environment for the Q4 release is now live for internal QA.',
    timestamp: '09:42 AM',
  },
  {
    id: 'msg-2',
    channelId: 'ch-general',
    senderName: 'Rohan Verma',
    senderInitials: 'RV',
    senderRole: 'Design Lead',
    content: 'Updated the merchant onboarding screens with the new teal/navy contrast tokens. Ready for review.',
    timestamp: '10:15 AM',
    convertedTaskId: 'tsk-2',
  },
  {
    id: 'msg-3',
    channelId: 'ch-product',
    senderName: 'Ananya Iyer',
    senderInitials: 'AI',
    senderRole: 'Compliance Officer',
    content: 'Please ensure the GST invoice export format matches the latest circular before Friday.',
    timestamp: '11:05 AM',
  },
  {
    id: 'msg-4',
    channelId: 'ch-product',
    senderName: 'Aarav Sharma',
    senderInitials: 'AS',
    senderRole: 'Product Lead',
    content: 'Noted @Ananya. Let us convert this into a tracked task for the backend squad.',
    timestamp: '11:12 AM',
  },
]

export const DEMO_DOCS: DocumentPage[] = [
  {
    id: 'doc-1',
    title: 'Q4 Product Launch Playbook',
    category: 'Product',
    updatedAt: '2 hours ago',
    updatedBy: 'Aarav Sharma',
    excerpt: 'Launch checklist, rollout phases, and customer support readiness for Q4.',
    content:
      '# Q4 Product Launch Playbook\n\n## Overview\nThis document outlines the phased rollout of our unified merchant dashboard across Bengaluru, Mumbai, and Delhi NCR pilot customers.\n\n## Key Milestones\n- Internal QA sign-off\n- Compliance & GST export verification\n- Pilot customer onboarding (50 accounts)',
  },
  {
    id: 'doc-2',
    title: 'API Security & RBAC Guidelines',
    category: 'Engineering',
    updatedAt: 'Yesterday',
    updatedBy: 'Priya Nair',
    excerpt: 'Standard operating procedures for workspace isolation and token management.',
    content:
      '# API Security & RBAC Guidelines\n\nAll workspace queries must enforce Row-Level Security (RLS) at the database layer. Never expose service role keys in client bundles.',
  },
  {
    id: 'doc-3',
    title: 'Design System & Typography',
    category: 'Design',
    updatedAt: '3 days ago',
    updatedBy: 'Rohan Verma',
    excerpt: 'Color palette, spacing scale, and accessibility contrast standards.',
    content:
      '# Design System & Typography\n\nPrimary text uses dark navy (`#0f172a`), backgrounds use clean white/slate-50, and primary actions use teal (`#0d9488`).',
  },
]

export const DEMO_PROJECTS: Project[] = [
  {
    id: 'prj-1',
    name: 'Merchant Dashboard v2',
    description: 'Unified analytics, settlements, and GST reporting for Indian SMEs.',
    status: 'On Track',
    progress: 72,
    dueDate: 'Dec 18, 2026',
    lead: 'Aarav Sharma',
    taskCount: 18,
  },
  {
    id: 'prj-2',
    name: 'ERP & Tally Connector',
    description: 'Two-way invoice and ledger synchronization with TallyPrime.',
    status: 'At Risk',
    progress: 45,
    dueDate: 'Dec 28, 2026',
    lead: 'Priya Nair',
    taskCount: 12,
  },
  {
    id: 'prj-3',
    name: 'Mobile App Foundation',
    description: 'Shared API contracts and push notification architecture.',
    status: 'On Track',
    progress: 88,
    dueDate: 'Jan 10, 2027',
    lead: 'Rohan Verma',
    taskCount: 9,
  },
]

export const DEMO_TASKS: TaskItem[] = [
  {
    id: 'tsk-1',
    title: 'Verify GST invoice export schema',
    projectId: 'prj-1',
    projectName: 'Merchant Dashboard v2',
    status: 'In Progress',
    priority: 'High',
    assignee: 'Aarav Sharma',
    dueDate: 'Dec 06',
    sourceMessageId: 'msg-3',
  },
  {
    id: 'tsk-2',
    title: 'Review merchant onboarding contrast tokens',
    projectId: 'prj-1',
    projectName: 'Merchant Dashboard v2',
    status: 'Review',
    priority: 'Medium',
    assignee: 'Rohan Verma',
    dueDate: 'Dec 05',
    sourceMessageId: 'msg-2',
  },
  {
    id: 'tsk-3',
    title: 'Implement TallyPrime webhook retry queue',
    projectId: 'prj-2',
    projectName: 'ERP & Tally Connector',
    status: 'Todo',
    priority: 'High',
    assignee: 'Priya Nair',
    dueDate: 'Dec 09',
  },
  {
    id: 'tsk-4',
    title: 'Finalize workspace RBAC audit checklist',
    projectId: 'prj-3',
    projectName: 'Mobile App Foundation',
    status: 'Done',
    priority: 'Low',
    assignee: 'Ananya Iyer',
    dueDate: 'Dec 02',
  },
]

export const DEMO_ACTIVITY: ActivityItem[] = [
  {
    id: 'act-1',
    actor: 'Ananya Iyer',
    action: 'flagged a compliance check in',
    target: '#product-launch-q4',
    timestamp: '18 mins ago',
    type: 'message',
  },
  {
    id: 'act-2',
    actor: 'Aarav Sharma',
    action: 'updated document',
    target: 'Q4 Product Launch Playbook',
    timestamp: '2 hours ago',
    type: 'doc',
  },
  {
    id: 'act-3',
    actor: 'Rohan Verma',
    action: 'moved task to Review:',
    target: 'Review merchant onboarding contrast tokens',
    timestamp: '3 hours ago',
    type: 'task',
  },
  {
    id: 'act-4',
    actor: 'Priya Nair',
    action: 'updated progress on',
    target: 'ERP & Tally Connector (45%)',
    timestamp: 'Yesterday',
    type: 'project',
  },
]
