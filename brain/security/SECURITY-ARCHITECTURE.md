# Security Architecture (`VERIFIED`)

## Authentication
- Managed by Supabase Auth (`src/lib/supabase.ts`, `src/features/auth/AuthContext.tsx`).
- Session persisted in browser storage (`persistSession: true`, `autoRefreshToken: true`).
- Protected routes wrapped in `ProtectedRoute` (`src/features/auth/ProtectedRoute.tsx`).

## Authorization & Workspace Isolation
- **Database-level:** PostgreSQL Row-Level Security (RLS) scopes all workspace data to `workspace_members` and `auth.uid()`.
- **Role Hierarchy:** `owner`, `admin`, `member`, `guest`.
- **Guest Restrictions (`0020_security_remediation.sql`):** Guests are restricted from `INSERT` and `UPDATE` on `projects`, `tasks`, and `pages`.
- **Immutable Ownership (`0020_security_remediation.sql`):** `BEFORE UPDATE` trigger prevents changing `workspace_id` or `created_by` on `projects` and `tasks`.

## Frontend Secret Hygiene
- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are referenced in `src/lib/supabase.ts`.
- Service-role keys are never used in frontend code.
