# KaryaSetu — Engineering & Agent Rules

## Stack
- **Frontend:** React, Vite, TypeScript, Tailwind CSS v4, Lucide icons, TipTap (`@tiptap/react`)
- **Backend / Database:** Supabase (PostgreSQL, Auth, Realtime, Storage) with Row-Level Security (RLS)
- **Hosting:** Cloudflare Workers Static Assets (`wrangler.jsonc`, `not_found_handling = "single-page-application"`)
- **Testing:** Vitest + React Testing Library (`jsdom`)

## Core Rules
1. **Inspect before editing:** Read existing services, pages, and `supabase/migrations/` before modifying code or schema.
2. **Workspace Isolation & RLS:** Never disable RLS or add unrestricted `WITH CHECK (true)` policies. All queries and mutations must scope to `activeWorkspace.id` (a real UUID) and `auth.uid()`.
3. **No Demo Data Leaks:** Never show `src/data/mockData.ts` to authenticated users when Supabase is configured. Surface explicit error states on query failure.
4. **No Secrets in Frontend:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` may be used in browser code. Never commit `.env` or `.env.local`.
5. **Database Migrations:** Add sequential migrations in `supabase/migrations/` (`0021_*.sql`, etc.). Do not edit historical migrations or apply them automatically without review.
6. **Windows PowerShell Commands:** Use `npm.cmd run test`, `npx.cmd tsc --noEmit`, and `npm.cmd run build` (avoid `npm.ps1` execution policy blocks).
