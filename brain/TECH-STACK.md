# Tech Stack (`VERIFIED`)

All versions below are verified from `package.json` and `wrangler.jsonc`.

## Frontend
- **Framework:** React `^19.3.1` (`react`, `react-dom`)
- **Language:** TypeScript `~7.0.2`
- **Bundler:** Vite `^8.4.0` (`@vitejs/plugin-react` `^6.3.0`)
- **Styling:** Tailwind CSS v4 (`tailwindcss` `^4.3.5`, `@tailwindcss/vite` `^4.3.5`), `clsx`, `tailwind-merge`, `class-variance-authority`
- **Routing:** `react-router-dom` `^7.18.7`
- **Icons:** `lucide-react` `^1.86.0`
- **Rich Text Editor:** TipTap `^3.35.1` (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-link`)

## Backend & Database
- **BaaS:** Supabase (`@supabase/supabase-js` `^2.120.0`, `@supabase/ssr` `^0.12.7`)
- **Database:** PostgreSQL with Row-Level Security (RLS) and PL/pgSQL RPCs (`supabase/migrations/0001`–`0020`)
- **Realtime:** Supabase Realtime (`postgres_changes` subscriptions in `src/features/messaging/messagingService.ts`)
- **Storage:** Supabase Storage (attachments)

## Hosting & Deployment
- **Platform:** Cloudflare Workers Static Assets (`wrangler.jsonc`, `not_found_handling: "single-page-application"`, `assets.directory: "./dist"`)

## Testing & Linting
- **Test Runner:** Vitest `^5.1.2` with `jsdom` `^31.0.1`
- **Testing Utilities:** `@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^8.0.0`, `@testing-library/user-event` `^14.6.14`
- **Linter:** `oxlint` `^1.94.0`
