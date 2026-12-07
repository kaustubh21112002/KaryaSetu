# Documentation Status & Maintenance (`VERIFIED`)

## Coverage Calculation
- **Entry points & Configs (`package.json`, `vite.config.ts`, `wrangler.jsonc`, `src/App.tsx`, `src/lib/supabase.ts`):** 100% inspected & documented.
- **Core Contexts (`AuthContext.tsx`, `WorkspaceContext.tsx`):** 100% inspected & documented.
- **Feature Services & Pages:** Mapped in `FILE-MAP.md`; core behaviors verified via source inspection and Vitest suite (10 test files, 53 tests).
- **Database Migrations (`0001`–`0020`):** All 20 migration filenames verified; key tables, RPCs, and `0020` security rules documented.
- **Estimated Overall Coverage:** ~85% (remaining ~15% is per-column field-level schema documentation across all 20 SQL files).

## Maintenance Rules
1. Never claim documentation is up to date without checking against source files.
2. When a feature or migration changes, update the corresponding `/brain/` document.
3. Never include secrets, tokens, or `.env` values in `/brain/`.
