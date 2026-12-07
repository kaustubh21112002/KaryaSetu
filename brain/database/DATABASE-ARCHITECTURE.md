# Database Architecture (`VERIFIED`)

KaryaSetu uses **Supabase PostgreSQL** with Row-Level Security (RLS) enabled on application tables and sequential SQL migrations in `supabase/migrations/`.

## Migration Sequence (`0001`–`0020`)
- `0001_profiles.sql` — User profiles (`public.profiles`)
- `0002_workspaces.sql` — Workspaces, `workspace_members`, invitations
- `0003_communication.sql` — Channels, channel members, messages
- `0004_knowledge.sql` — Pages, page comments, page versions
- `0005_projects_tasks_links.sql` — Projects, tasks, and `convert_message_to_task`
- `0006_public_api.sql` — Workspace API keys
- `0007_direct_messaging.sql` — Direct message conversations & participants
- `0008`–`0018` — Grants, RLS fixes for workspace/channel/page creation, reactions & attachments (`0014`), attachment SELECT policy (`0015`), page comments edit/delete (`0018`)
- `0019_page_versioning_rpcs.sql` — `save_page_with_versioning` and `restore_page_version` RPCs
- `0020_security_remediation.sql` — Guest INSERT/UPDATE restrictions, immutable `workspace_id`/`created_by` trigger on `projects`/`tasks`, and hardened `convert_message_to_task`

## Key RPCs (`VERIFIED` from service callers & migrations)
- `save_page_with_versioning(p_workspace_id, p_page_id, p_title, p_content)`
- `restore_page_version(p_workspace_id, p_page_id, p_version_id)`
- `convert_message_to_task(...)`
