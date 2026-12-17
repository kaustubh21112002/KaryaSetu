-- 0024_api_worker_grants.sql
-- Minimum required privileges for Cloudflare API Worker (service_role)

-- API-key authentication lookup
grant select
on table public.api_keys
to service_role;

-- Worker only updates last_used_at
grant update (last_used_at)
on table public.api_keys
to service_role;

-- Worker only inserts these request-log fields
grant insert (
    workspace_id,
    api_key_id,
    endpoint,
    method,
    status_code
)
on table public.api_request_logs
to service_role;
