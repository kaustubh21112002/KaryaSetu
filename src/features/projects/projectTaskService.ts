import type { SupabaseClient } from '@supabase/supabase-js'

export interface WorkspaceProject {
  id: string
  workspaceId: string
  name: string
  description: string
  status: 'On Track' | 'At Risk' | 'Completed'
  progress: number
  dueDate: string | null
}

export interface WorkspaceTask {
  id: string
  workspaceId: string
  projectId: string
  projectName: string
  title: string
  status: 'Todo' | 'In Progress' | 'Review' | 'Done'
  priority: 'Low' | 'Medium' | 'High'
  dueDate: string | null
  linkedMessageId?: string | null
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

export async function fetchWorkspaceProjects(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ data: WorkspaceProject[]; error: string | null }> {
  if (!workspaceId) return { data: [], error: 'Workspace ID is required.' }

  const { data, error } = await client
    .from('projects')
    .select('id, workspace_id, name, description, status, progress, due_date')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((p) => ({
      id: p.id,
      workspaceId: p.workspace_id,
      name: p.name,
      description: p.description ?? '',
      status: p.status,
      progress: p.progress ?? 0,
      dueDate: p.due_date ?? null,
    })),
    error: null,
  }
}

export async function createWorkspaceProject(
  client: SupabaseClient,
  input: {
    workspaceId: string
    userId: string
    name: string
    description?: string
    dueDate?: string | null
  }
): Promise<{ data: WorkspaceProject | null; error: string | null }> {
  const cleanName = input.name.trim()
  if (!input.workspaceId || !input.userId) {
    return { data: null, error: 'Workspace and user authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID. Please select or create a valid workspace.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID. Please select or create a valid workspace.' }
  }
  if (cleanName.length < 2) {
    return { data: null, error: 'Project name must be at least 2 characters.' }
  }

  const { data, error } = await client
    .from('projects')
    .insert({
      workspace_id: input.workspaceId,
      name: cleanName,
      description: (input.description ?? '').trim(),
      created_by: input.userId,
      lead_id: input.userId,
      due_date: input.dueDate || null,
    })
    .select('id, workspace_id, name, description, status, progress, due_date')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to create project.' }

  return {
    data: {
      id: data.id,
      workspaceId: data.workspace_id,
      name: data.name,
      description: data.description ?? '',
      status: data.status,
      progress: data.progress ?? 0,
      dueDate: data.due_date ?? null,
    },
    error: null,
  }
}

export async function fetchWorkspaceTasks(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ data: WorkspaceTask[]; error: string | null }> {
  if (!workspaceId) return { data: [], error: 'Workspace ID is required.' }

  const { data, error } = await client
    .from('tasks')
    .select('id, workspace_id, project_id, title, status, priority, due_date, projects ( name ), task_message_links ( message_id )')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((t: Record<string, unknown>) => {
      const proj = t.projects as { name?: string } | null
      const links = (t.task_message_links as Array<{ message_id?: string }> | null) ?? []
      return {
        id: t.id as string,
        workspaceId: t.workspace_id as string,
        projectId: t.project_id as string,
        projectName: proj?.name ?? 'Project',
        title: t.title as string,
        status: t.status as WorkspaceTask['status'],
        priority: t.priority as WorkspaceTask['priority'],
        dueDate: (t.due_date as string | null) ?? null,
        linkedMessageId: links[0]?.message_id ?? null,
      }
    }),
    error: null,
  }
}

export async function createWorkspaceTask(
  client: SupabaseClient,
  input: {
    workspaceId: string
    userId: string
    projectId: string
    title: string
    priority?: WorkspaceTask['priority']
    status?: WorkspaceTask['status']
    assigneeId?: string | null
    dueDate?: string | null
  }
): Promise<{ data: WorkspaceTask | null; error: string | null }> {
  const cleanTitle = input.title.trim()
  if (!input.workspaceId || !input.userId) {
    return { data: null, error: 'Workspace and user authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID. Please select or create a valid workspace.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID. Please select or create a valid workspace.' }
  }
  if (!input.projectId) {
    return { data: null, error: 'A target project is required.' }
  }
  if (!cleanTitle) {
    return { data: null, error: 'Task title cannot be empty.' }
  }

  // Verify target project belongs to the same workspace
  const { data: proj, error: projErr } = await client
    .from('projects')
    .select('id, workspace_id, name')
    .eq('id', input.projectId)
    .eq('workspace_id', input.workspaceId)
    .maybeSingle()

  if (projErr) return { data: null, error: projErr.message }
  if (!proj) {
    return { data: null, error: 'Selected project does not belong to the active workspace.' }
  }

  const { data, error } = await client
    .from('tasks')
    .insert({
      workspace_id: input.workspaceId,
      project_id: input.projectId,
      title: cleanTitle,
      priority: input.priority ?? 'Medium',
      status: input.status ?? 'Todo',
      assignee_id: input.assigneeId || null,
      due_date: input.dueDate || null,
      created_by: input.userId,
    })
    .select('id, workspace_id, project_id, title, status, priority, due_date')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to create task.' }

  return {
    data: {
      id: data.id,
      workspaceId: data.workspace_id,
      projectId: data.project_id,
      projectName: proj.name,
      title: data.title,
      status: data.status,
      priority: data.priority,
      dueDate: data.due_date ?? null,
    },
    error: null,
  }
}

export async function updateWorkspaceTaskStatus(
  client: SupabaseClient,
  input: {
    workspaceId: string
    taskId: string
    status: WorkspaceTask['status']
  }
): Promise<{ error: string | null }> {
  if (!input.workspaceId || !input.taskId) {
    return { error: 'Workspace ID and Task ID are required.' }
  }

  const { error } = await client
    .from('tasks')
    .update({ status: input.status })
    .eq('id', input.taskId)
    .eq('workspace_id', input.workspaceId)

  return { error: error ? error.message : null }
}
