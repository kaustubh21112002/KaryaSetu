import type { SupabaseClient } from '@supabase/supabase-js'
import type { VerifiedApiKey } from '../auth'
import { parseValidatedJson } from '../requestValidation'
import { jsonError, jsonSuccess } from '../response'
import { hasScope } from '../scopes'

const ALLOWED_STATUSES = ['Todo', 'In Progress', 'Review', 'Done'] as const
const ALLOWED_PRIORITIES = ['Low', 'Medium', 'High'] as const
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function handleGetTasks(
  client: SupabaseClient,
  key: VerifiedApiKey,
  url: URL,
  requestId: string
): Promise<Response> {
  if (!hasScope(key.scopes, 'tasks:read')) {
    return jsonError('INSUFFICIENT_SCOPE', 'The API key requires tasks:read scope.', requestId, 403)
  }

  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 25) || 25, 1), 100)
  const offset = Math.max(Number(url.searchParams.get('offset') ?? 0) || 0, 0)
  const status = url.searchParams.get('status')
  const projectId = url.searchParams.get('project_id')

  let query = client
    .from('tasks')
    .select('id, workspace_id, project_id, title, status, priority, due_date, assignee_id, created_at')
    .eq('workspace_id', key.workspaceId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (status && (ALLOWED_STATUSES as readonly string[]).includes(status)) {
    query = query.eq('status', status)
  }
  if (projectId && UUID_REGEX.test(projectId)) {
    query = query.eq('project_id', projectId)
  }

  const { data, error } = await query
  if (error) {
    return jsonError('QUERY_FAILED', 'Unable to fetch tasks.', requestId, 500)
  }

  return jsonSuccess({ tasks: data ?? [], pagination: { limit, offset } }, requestId, 200)
}

export async function handleCreateTask(
  client: SupabaseClient,
  key: VerifiedApiKey,
  request: Request,
  requestId: string
): Promise<Response> {
  if (!hasScope(key.scopes, 'tasks:write')) {
    return jsonError('INSUFFICIENT_SCOPE', 'The API key requires tasks:write scope.', requestId, 403)
  }

  const { data: body, errorResponse } = await parseValidatedJson(
    request,
    ['title', 'project_id', 'status', 'priority', 'due_date', 'assignee_id'],
    requestId
  )
  if (errorResponse || !body) {
    return errorResponse!
  }

  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const projectId = typeof body.project_id === 'string' ? body.project_id.trim() : ''
  const status = typeof body.status === 'string' ? body.status : 'Todo'
  const priority = typeof body.priority === 'string' ? body.priority : 'Medium'
  const dueDate = typeof body.due_date === 'string' ? body.due_date : null
  const assigneeId = typeof body.assignee_id === 'string' ? body.assignee_id.trim() : null

  if (title.length < 2) {
    return jsonError('VALIDATION_ERROR', 'Task title must be at least 2 characters.', requestId, 400)
  }
  if (!UUID_REGEX.test(projectId)) {
    return jsonError('VALIDATION_ERROR', 'Valid project_id UUID is required.', requestId, 400)
  }
  if (!(ALLOWED_STATUSES as readonly string[]).includes(status)) {
    return jsonError('VALIDATION_ERROR', 'Invalid task status.', requestId, 400)
  }
  if (!(ALLOWED_PRIORITIES as readonly string[]).includes(priority)) {
    return jsonError('VALIDATION_ERROR', 'Invalid task priority.', requestId, 400)
  }

  // Verify project belongs to verified key's workspace
  const { data: projectRow } = await client
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('workspace_id', key.workspaceId)
    .maybeSingle()

  if (!projectRow) {
    return jsonError('INVALID_PROJECT', 'Project not found in this workspace.', requestId, 404)
  }

  // Verify assignee belongs to verified key's workspace if provided
  if (assigneeId) {
    if (!UUID_REGEX.test(assigneeId)) {
      return jsonError('VALIDATION_ERROR', 'Invalid assignee_id UUID.', requestId, 400)
    }
    const { data: memberRow } = await client
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', key.workspaceId)
      .eq('user_id', assigneeId)
      .maybeSingle()

    if (!memberRow) {
      return jsonError('INVALID_ASSIGNEE', 'Assignee is not a member of this workspace.', requestId, 400)
    }
  }

  const { data, error } = await client
    .from('tasks')
    .insert({
      workspace_id: key.workspaceId,
      project_id: projectId,
      title,
      status,
      priority,
      due_date: dueDate,
      assignee_id: assigneeId,
      created_by: key.createdBy,
    })
    .select('id, workspace_id, project_id, title, status, priority, due_date, assignee_id, created_at')
    .single()

  if (error || !data) {
    return jsonError('CREATE_FAILED', 'Unable to create task.', requestId, 500)
  }

  return jsonSuccess({ task: data }, requestId, 201)
}

export async function handlePatchTask(
  client: SupabaseClient,
  key: VerifiedApiKey,
  taskId: string,
  request: Request,
  requestId: string
): Promise<Response> {
  if (!hasScope(key.scopes, 'tasks:write')) {
    return jsonError('INSUFFICIENT_SCOPE', 'The API key requires tasks:write scope.', requestId, 403)
  }
  if (!UUID_REGEX.test(taskId)) {
    return jsonError('VALIDATION_ERROR', 'Invalid task ID.', requestId, 400)
  }

  const { data: body, errorResponse } = await parseValidatedJson(
    request,
    ['title', 'status', 'priority', 'due_date'],
    requestId
  )
  if (errorResponse || !body) {
    return errorResponse!
  }

  const updates: Record<string, unknown> = {}
  if (typeof body.title === 'string') {
    const clean = body.title.trim()
    if (clean.length < 2) {
      return jsonError('VALIDATION_ERROR', 'Task title must be at least 2 characters.', requestId, 400)
    }
    updates.title = clean
  }
  if (typeof body.status === 'string') {
    if (!(ALLOWED_STATUSES as readonly string[]).includes(body.status)) {
      return jsonError('VALIDATION_ERROR', 'Invalid task status.', requestId, 400)
    }
    updates.status = body.status
  }
  if (typeof body.priority === 'string') {
    if (!(ALLOWED_PRIORITIES as readonly string[]).includes(body.priority)) {
      return jsonError('VALIDATION_ERROR', 'Invalid task priority.', requestId, 400)
    }
    updates.priority = body.priority
  }
  if (body.due_date === null || typeof body.due_date === 'string') {
    updates.due_date = body.due_date
  }

  if (Object.keys(updates).length === 0) {
    return jsonError('VALIDATION_ERROR', 'No valid updatable fields provided.', requestId, 400)
  }

  const { data, error } = await client
    .from('tasks')
    .update(updates)
    .eq('id', taskId)
    .eq('workspace_id', key.workspaceId)
    .select('id, workspace_id, project_id, title, status, priority, due_date, assignee_id, created_at')
    .maybeSingle()

  if (error) {
    return jsonError('UPDATE_FAILED', 'Unable to update task.', requestId, 500)
  }
  if (!data) {
    return jsonError('TASK_NOT_FOUND', 'Task not found in this workspace.', requestId, 404)
  }

  return jsonSuccess({ task: data }, requestId, 200)
}
