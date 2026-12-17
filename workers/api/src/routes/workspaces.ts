import type { SupabaseClient } from '@supabase/supabase-js'
import type { VerifiedApiKey } from '../auth'
import { jsonError, jsonSuccess } from '../response'
import { hasScope } from '../scopes'

export async function handleGetWorkspaces(
  client: SupabaseClient,
  key: VerifiedApiKey,
  requestId: string
): Promise<Response> {
  if (!hasScope(key.scopes, 'workspaces:read')) {
    return jsonError('INSUFFICIENT_SCOPE', 'The API key requires workspaces:read scope.', requestId, 403)
  }

  const { data, error } = await client
    .from('workspaces')
    .select('id, name, slug, created_at')
    .eq('id', key.workspaceId)
    .maybeSingle()

  if (error || !data) {
    return jsonError('WORKSPACE_NOT_FOUND', 'Workspace not found.', requestId, 404)
  }

  return jsonSuccess({ workspace: data }, requestId, 200)
}
