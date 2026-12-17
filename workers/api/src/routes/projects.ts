import type { SupabaseClient } from '@supabase/supabase-js'
import type { VerifiedApiKey } from '../auth'
import { parseValidatedJson } from '../requestValidation'
import { jsonError, jsonSuccess } from '../response'
import { hasScope } from '../scopes'

export async function handleGetProjects(
  client: SupabaseClient,
  key: VerifiedApiKey,
  url: URL,
  requestId: string
): Promise<Response> {
  if (!hasScope(key.scopes, 'projects:read')) {
    return jsonError('INSUFFICIENT_SCOPE', 'The API key requires projects:read scope.', requestId, 403)
  }

  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 25) || 25, 1), 100)
  const offset = Math.max(Number(url.searchParams.get('offset') ?? 0) || 0, 0)

  const { data, error } = await client
    .from('projects')
    .select('id, workspace_id, name, description, status, progress, due_date, created_at')
    .eq('workspace_id', key.workspaceId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) {
    return jsonError('QUERY_FAILED', 'Unable to fetch projects.', requestId, 500)
  }

  return jsonSuccess({ projects: data ?? [], pagination: { limit, offset } }, requestId, 200)
}

export async function handleCreateProject(
  client: SupabaseClient,
  key: VerifiedApiKey,
  request: Request,
  requestId: string
): Promise<Response> {
  if (!hasScope(key.scopes, 'projects:write')) {
    return jsonError('INSUFFICIENT_SCOPE', 'The API key requires projects:write scope.', requestId, 403)
  }

  const { data: body, errorResponse } = await parseValidatedJson(
    request,
    ['name', 'description'],
    requestId
  )
  if (errorResponse || !body) {
    return errorResponse!
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  if (name.length < 2) {
    return jsonError('VALIDATION_ERROR', 'Project name must be at least 2 characters.', requestId, 400)
  }

  const { data, error } = await client
    .from('projects')
    .insert({
      workspace_id: key.workspaceId,
      name,
      description,
      created_by: key.createdBy,
      lead_id: key.createdBy,
      status: 'On Track',
      progress: 0,
    })
    .select('id, workspace_id, name, description, status, progress, due_date, created_at')
    .single()

  if (error || !data) {
    return jsonError('CREATE_FAILED', 'Unable to create project.', requestId, 500)
  }

  return jsonSuccess({ project: data }, requestId, 201)
}
