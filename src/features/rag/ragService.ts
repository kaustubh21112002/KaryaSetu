import type { SupabaseClient } from '@supabase/supabase-js'
import { isValidUuid } from '@/features/projects/projectTaskService'
import type { WorkspaceRole } from '@/features/workspaces/workspacePermissions'

export interface RagQueryInput {
  workspaceId: string
  userId: string
  userRole: WorkspaceRole
  query: string
  limit?: number
}

export interface RagSourceSnippet {
  id: string
  workspaceId: string
  title: string
  snippet: string
  sourceType: 'page'
}

/**
 * Workspace-scoped, permission-filtered RAG retrieval.
 * Enforces workspace_id UUID validation and excludes restricted pages for guests.
 */
export async function queryWorkspaceKnowledgeForRag(
  client: SupabaseClient,
  input: RagQueryInput
): Promise<{ data: RagSourceSnippet[]; error: string | null }> {
  if (!isValidUuid(input.workspaceId) || !isValidUuid(input.userId)) {
    return { data: [], error: 'Valid workspaceId and userId are required.' }
  }

  const cleanQuery = input.query.trim()
  if (!cleanQuery) {
    return { data: [], error: 'Search query cannot be empty.' }
  }

  const limit = Math.min(Math.max(input.limit ?? 5, 1), 20)

  let queryBuilder = client
    .from('pages')
    .select('id, workspace_id, title, content, is_restricted')
    .eq('workspace_id', input.workspaceId)
    .ilike('title', `%${cleanQuery}%`)
    .limit(limit)

  if (input.userRole === 'guest') {
    queryBuilder = queryBuilder.eq('is_restricted', false)
  }

  const { data, error } = await queryBuilder
  if (error) {
    return { data: [], error: error.message }
  }

  const rows = (data ?? []) as Array<{
    id: string
    workspace_id: string
    title: string
    content: string | null
    is_restricted?: boolean
  }>

  // Defense-in-depth: strictly filter out any row not matching input.workspaceId
  const scoped = rows
    .filter((row) => row.workspace_id === input.workspaceId)
    .filter((row) => !(input.userRole === 'guest' && row.is_restricted))
    .map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      title: row.title,
      snippet: (row.content ?? '').replace(/<[^>]+>/g, ' ').trim().slice(0, 240),
      sourceType: 'page' as const,
    }))

  return { data: scoped, error: null }
}
