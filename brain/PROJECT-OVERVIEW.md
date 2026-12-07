# Project Overview (`VERIFIED`)

## Purpose
**KaryaSetu** is a collaborative workspace platform combining real-time team messaging, hierarchical knowledge documentation, project/task management, and developer API key management.

## Core Features (`VERIFIED`)
1. **Workspaces & Membership** (`src/features/workspaces/WorkspaceContext.tsx`, `src/pages/SettingsPage.tsx`)
   - Multi-workspace support with role-based access (`owner`, `admin`, `member`, `guest`).
   - Member invitations and role management.
2. **Real-Time Communication** (`src/pages/ChatPage.tsx`, `src/features/messaging/messagingService.ts`)
   - Public and private channels, direct messages (DMs), message editing/deletion, reactions, and file attachments.
   - Convert chat messages directly into tasks (`src/features/tasks/ConvertMessageToTaskModal.tsx`).
3. **Knowledge Base** (`src/pages/KnowledgePage.tsx`, `src/features/knowledge/knowledgeService.ts`)
   - Hierarchical pages and subpages edited with TipTap (`@tiptap/react`).
   - Page comments, version history snapshots (`save_page_with_versioning`), and version restoration (`restore_page_version`).
4. **Projects & Tasks** (`src/pages/ProjectsPage.tsx`, `src/pages/TasksPage.tsx`, `src/features/projects/projectTaskService.ts`)
   - Project tracking and task management scoped to `activeWorkspace.id`.
5. **Developer API Keys** (`src/pages/DeveloperPage.tsx`, `src/features/developer/apiKeyService.ts`)
   - Workspace API key management.

## User Roles (`VERIFIED`)
Defined in `src/features/workspaces/workspacePermissions.ts` and enforced in PostgreSQL RLS:
- `owner`
- `admin`
- `member`
- `guest`
