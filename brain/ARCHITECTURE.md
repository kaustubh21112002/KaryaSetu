# System Architecture (`VERIFIED`)

KaryaSetu is a **Single-Page Application (SPA)** served as static assets from Cloudflare Workers, communicating directly with **Supabase** (Auth, PostgREST, RPCs, Realtime, Storage) from the browser.

```mermaid
flowchart LR
  User["Browser (React 19 SPA)"] -->|Auth / REST / RPC / Storage| Supabase["Supabase (Postgres + RLS + Auth + Storage)"]
  User -->|WebSocket postgres_changes| Realtime["Supabase Realtime"]
  CF["Cloudflare Workers Static Assets"] -->|Serves ./dist| User
```

## State & Data Flow
1. **Authentication (`src/features/auth/AuthContext.tsx`):**
   - `AuthProvider` initializes session via `supabase.auth.getSession()` and listens to `supabase.auth.onAuthStateChange`.
   - Fetches or upserts the user's row in `public.profiles`.
2. **Workspace Context (`src/features/workspaces/WorkspaceContext.tsx`):**
   - `WorkspaceProvider` loads `workspace_members` joined with `workspaces` for `user.id`.
   - Maintains `activeWorkspace`, `members`, and `invitations`.
   - Refreshes workspace and member state on `document.visibilitychange` when returning to a tab.
3. **Feature Services (`src/features/*/*Service.ts`):**
   - Pages call service functions (`projectTaskService`, `knowledgeService`, `messagingService`, `apiKeyService`) passing the `SupabaseClient` and `activeWorkspace.id`.
   - Demo data (`src/data/mockData.ts`) is only used when `isSupabaseConfigured` is `false`.
4. **Routing (`src/App.tsx`):**
   - Public routes: `/`, `/login`, `/register`, `/forgot-password`.
   - Protected routes (`ProtectedRoute`): `/onboarding`, `/app` (`DashboardPage`, `ChatPage`, `KnowledgePage`, `ProjectsPage`, `TasksPage`, `SettingsPage`, `DeveloperPage`).
