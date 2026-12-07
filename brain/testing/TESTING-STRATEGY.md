# Testing Strategy (`VERIFIED`)

## Stack
- **Runner:** Vitest (`^5.1.2`) with `jsdom` (`^31.0.1`)
- **Libraries:** `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`
- **Setup:** `src/test/setup.ts`

## Verified Test Suites (`npm.cmd run test` — 10 files, 53 tests passing)
- `src/features/knowledge/knowledgeService.test.ts` (3 tests)
- `src/features/projects/projectTaskService.test.ts` (5 tests)
- `src/features/messaging/messagingService.test.ts` (7 tests)
- `src/features/workspaces/workspacePermissions.test.ts` (4 tests)
- `src/features/developer/apiKeyService.test.ts` (5 tests)
- `src/pages/DeveloperPage.test.tsx` (4 tests)
- `src/pages/TasksPage.test.tsx` (6 tests)
- `src/pages/ProjectsPage.test.tsx` (7 tests)
- `src/pages/ChatPage.test.tsx` (7 tests)
- `src/pages/KnowledgePage.test.tsx` (5 tests)

## Gaps (`NOT IMPLEMENTED` / `UNKNOWN`)
- Live multi-user Supabase RLS integration tests are not automated in Vitest (unit/component tests mock Supabase client calls).
