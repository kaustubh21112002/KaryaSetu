# File Map & Code Navigation (`VERIFIED`)

## Entry Points & Configuration
- `index.html` / `src/main.tsx` — Application mount
- `src/App.tsx` — Lazy-loaded routes, `AuthProvider`, `WorkspaceProvider`, `ProtectedRoute`, `AppShell`
- `src/lib/supabase.ts` — Supabase client initialization (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)
- `vite.config.ts` — Vite + React + Tailwind v4 + `@` alias (`./src`)
- `wrangler.jsonc` — Cloudflare Workers static asset configuration (`./dist`)
- `package.json` — Scripts (`dev`, `build`, `test`, `lint`, `preview`)

## Feature Modules (`src/features/`)
- `src/features/auth/AuthContext.tsx` — Auth state, `signIn`, `signUp`, `signOut`, `sendPasswordReset`
- `src/features/auth/ProtectedRoute.tsx` — Route guard for authenticated routes
- `src/features/workspaces/WorkspaceContext.tsx` — Workspace selection, creation, renaming, members, invitations
- `src/features/workspaces/workspacePermissions.ts` — Role permission helpers (`owner`, `admin`, `member`, `guest`)
- `src/features/projects/projectTaskService.ts` — Projects & tasks CRUD
- `src/features/knowledge/knowledgeService.ts` — Pages, comments, `savePageWithVersioning`, `restorePageVersion`
- `src/features/messaging/messagingService.ts` — Channels, DMs, messages, reactions, attachments, Realtime subscriptions
- `src/features/developer/apiKeyService.ts` — Workspace API key management
- `src/features/tasks/ConvertMessageToTaskModal.tsx` — UI modal calling `convert_message_to_task`

## Pages (`src/pages/`)
- `LandingPage.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`, `ForgotPasswordPage.tsx`, `OnboardingPage.tsx`
- `DashboardPage.tsx`, `ChatPage.tsx`, `KnowledgePage.tsx`, `ProjectsPage.tsx`, `TasksPage.tsx`, `SettingsPage.tsx`, `DeveloperPage.tsx`

## Database Migrations (`supabase/migrations/`)
- `0001_profiles.sql` through `0020_security_remediation.sql`
