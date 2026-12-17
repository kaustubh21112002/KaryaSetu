# KaryaSetu Public API Gateway (`/v1`)

Separately deployable Cloudflare Worker providing a workspace-isolated, scope-authorized REST API for KaryaSetu.

## Required Worker Secrets
Configure via Wrangler (never commit secrets or put them in `VITE_*` variables):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional KV binding in `workers/api/wrangler.jsonc`:
- `RATE_LIMIT_KV` (for distributed per-key, per-workspace, per-IP, and global rate limiting)

## Local Development & Deployment
```bash
# Local dev
npx wrangler dev --config workers/api/wrangler.jsonc

# Deploy Worker
npx wrangler deploy --config workers/api/wrangler.jsonc
```

## Endpoints & Scopes
- `GET /v1/health` — Public health check
- `GET /v1/workspaces` — Requires `workspaces:read`
- `GET /v1/projects` — Requires `projects:read` (supports `limit`, `offset`)
- `POST /v1/projects` — Requires `projects:write`
- `GET /v1/tasks` — Requires `tasks:read` (supports `limit`, `offset`, `status`, `project_id`)
- `POST /v1/tasks` — Requires `tasks:write`
- `PATCH /v1/tasks/:id` — Requires `tasks:write`

## Example Request
```bash
curl -H "Authorization: Bearer ks_live_your_api_key_here" \
  https://api.your-domain.com/v1/projects?limit=25
```
