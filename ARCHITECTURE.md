# KaryaSetu — System Architecture

## Overview
KaryaSetu is a multi-tenant team collaboration platform combining team messaging, knowledge management, project/task tracking, and conversation-to-task workflows.

## Frontend Architecture
- **Entry & Routing (`src/App.tsx`):** Route-level code splitting via `React.lazy` and `Suspense`, guarded by `ProtectedRoute`.
- **Shell (`src/components/layout/AppShell.tsx`):** Far-left workspace rail, collapsible navigation sidebar, top bar with universal search (`Ctrl+K`), and responsive mobile drawer.
- **Contexts:**
  - `src/features/auth/AuthContext.tsx` — Supabase Auth session, login, registration, password recovery, and `profiles` sync.
  - `src/features/workspaces/WorkspaceContext.tsx` — Active workspace selection, member management, and role checks (`owner`, `admin`, `member`, `guest`).
- **Services:**
  - `src/features/projects/projectTaskService.ts` — Workspace-scoped projects, tasks, and `task_message_links`.
  - `src/features/messaging/messagingService.ts` — Channels, direct messages, threads, reactions, private Storage attachments (signed URLs), and Supabase Realtime subscriptions.
  - `src/features/knowledge/knowledgeService.ts` — Hierarchical pages, comments, and atomic version history/restore RPCs.
  - `src/features/developer/apiKeyService.ts` — Hashed API key management (`ks_live_...`, SHA-256).

## Database & Security (`supabase/migrations/0001`–`0020`)
- **Multi-Tenancy:** Every domain table is scoped to `workspace_id` and protected by PostgreSQL Row-Level Security (RLS).
- **Storage:** Private `chat-attachments` bucket (`public = false`) with path-validated `storage.objects` policies and 60-second signed URLs.
- **Atomic RPCs:** `convert_message_to_task`, `save_page_with_versioning`, `restore_page_version`, `start_direct_conversation`, `accept_workspace_invitation`.

## Deployment
- **Static Assets:** Built with `npm.cmd run build` into `dist/` and served via Cloudflare Workers Static Assets (`wrangler.jsonc`).
