# KaryaSetu Knowledge Base (`/brain/`)

This directory is the structured, evidence-based technical documentation for **KaryaSetu**, generated from direct inspection of the repository.

## Documentation Index

- [PROJECT-OVERVIEW.md](./PROJECT-OVERVIEW.md) — Product purpose, core features, user roles, and high-level workflows
- [TECH-STACK.md](./TECH-STACK.md) — Verified frontend, backend, database, testing, and hosting technologies
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, data flow, and Mermaid diagrams
- [FILE-MAP.md](./FILE-MAP.md) — Code navigation map for locating features, services, pages, and migrations
- [database/DATABASE-ARCHITECTURE.md](./database/DATABASE-ARCHITECTURE.md) — Supabase migrations (`0001`–`0020`), tables, RPCs, and RLS model
- [security/SECURITY-ARCHITECTURE.md](./security/SECURITY-ARCHITECTURE.md) — Authentication, workspace isolation, RBAC, and security rules
- [infrastructure/BUILD-AND-DEPLOY.md](./infrastructure/BUILD-AND-DEPLOY.md) — Environment variables, Vite build, and Cloudflare Workers static asset deployment
- [testing/TESTING-STRATEGY.md](./testing/TESTING-STRATEGY.md) — Vitest + React Testing Library setup and test coverage
- [maintenance/DOCUMENTATION-STATUS.md](./maintenance/DOCUMENTATION-STATUS.md) — Verification labels, coverage calculation, and maintenance rules

## Verification Labels Used

- `VERIFIED`: Confirmed directly from source files, configs, or test output.
- `INFERRED`: Strongly inferred from code structure.
- `UNKNOWN`: Cannot be established from available repository evidence.
- `NOT IMPLEMENTED`: Expected functionality is absent from inspected code.
- `PARTIALLY VERIFIED`: Only some aspects have been confirmed.
