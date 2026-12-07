# Build & Deployment (`VERIFIED`)

## Environment Variables
Referenced in `src/lib/supabase.ts`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

When either is missing, `isSupabaseConfigured` evaluates to `false` and `supabase` is `null` (falling back to demo mode in `WorkspaceContext`).

## Commands (Windows PowerShell)
Per `AGENTS.md`:
- `npx.cmd tsc --noEmit` — TypeScript typecheck
- `npm.cmd run test` — Run Vitest suite (`vitest run`)
- `npm.cmd run build` — Run `tsc -b && vite build` (outputs to `./dist`)
- `npm.cmd run lint` — Run `oxlint`

## Hosting (`wrangler.jsonc`)
- **Platform:** Cloudflare Workers Static Assets
- **Directory:** `./dist`
- **SPA Fallback:** `not_found_handling: "single-page-application"`
