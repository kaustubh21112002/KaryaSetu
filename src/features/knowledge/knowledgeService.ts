import type { SupabaseClient } from '@supabase/supabase-js'
import { isValidUuid } from '@/features/projects/projectTaskService'

export interface KnowledgePageRecord {
  id: string
  workspaceId: string
  parentId: string | null
  collection: string
  title: string
  content: string
  updatedAt: string
  createdBy: string
}

export interface PageCommentRecord {
  id: string
  pageId: string
  workspaceId: string
  authorId: string
  content: string
  createdAt: string
}

export interface PageVersionRecord {
  id: string
  pageId: string
  workspaceId: string
  title: string
  content: string
  savedBy: string
  createdAt: string
}

export async function fetchWorkspacePages(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ data: KnowledgePageRecord[]; error: string | null }> {
  if (!workspaceId) return { data: [], error: 'Workspace ID is required.' }
  if (!isValidUuid(workspaceId)) return { data: [], error: 'Invalid workspace ID.' }

  const { data, error } = await client
    .from('pages')
    .select('id, workspace_id, parent_id, collection, title, content, updated_at, created_by')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: true })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((p) => ({
      id: p.id,
      workspaceId: p.workspace_id,
      parentId: p.parent_id ?? null,
      collection: p.collection ?? 'General',
      title: p.title,
      content: p.content ?? '',
      updatedAt: p.updated_at,
      createdBy: p.created_by,
    })),
    error: null,
  }
}

export async function createWorkspacePage(
  client: SupabaseClient,
  input: {
    workspaceId: string
    userId: string
    parentId?: string | null
    title?: string
    collection?: string
    content?: string
  }
): Promise<{ data: KnowledgePageRecord | null; error: string | null }> {
  if (!input.workspaceId || !input.userId) {
    return { data: null, error: 'Workspace and user authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { data: null, error: 'Invalid workspace ID.' }
  }

  const { data, error } = await client
    .from('pages')
    .insert({
      workspace_id: input.workspaceId,
      parent_id: input.parentId ?? null,
      collection: input.collection ?? 'General',
      title: (input.title ?? 'Untitled Page').trim() || 'Untitled Page',
      content: input.content ?? '<p></p>',
      created_by: input.userId,
      updated_by: input.userId,
    })
    .select('id, workspace_id, parent_id, collection, title, content, updated_at, created_by')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to create page.' }

  return {
    data: {
      id: data.id,
      workspaceId: data.workspace_id,
      parentId: data.parent_id ?? null,
      collection: data.collection ?? 'General',
      title: data.title,
      content: data.content ?? '',
      updatedAt: data.updated_at,
      createdBy: data.created_by,
    },
    error: null,
  }
}

export async function updateWorkspacePage(
  client: SupabaseClient,
  input: {
    workspaceId: string
    pageId: string
    userId: string
    title: string
    content: string
  }
): Promise<{ updatedAt: string | null; error: string | null }> {
  if (!input.workspaceId || !input.pageId || !input.userId) {
    return { updatedAt: null, error: 'Workspace, page, and user authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { updatedAt: null, error: 'Invalid workspace ID.' }
  }

  const cleanTitle = input.title.trim() || 'Untitled Page'
  const { data, error } = await client
    .from('pages')
    .update({
      title: cleanTitle,
      content: input.content,
      updated_by: input.userId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.pageId)
    .eq('workspace_id', input.workspaceId)
    .select('updated_at')
    .single()

  if (error) return { updatedAt: null, error: error.message }
  return { updatedAt: data?.updated_at ?? new Date().toISOString(), error: null }
}

export async function deleteWorkspacePage(
  client: SupabaseClient,
  input: { workspaceId: string; pageId: string }
): Promise<{ error: string | null }> {
  if (!input.workspaceId || !input.pageId) {
    return { error: 'Workspace ID and Page ID are required.' }
  }
  if (!isValidUuid(input.workspaceId)) {
    return { error: 'Invalid workspace ID.' }
  }

  const { error } = await client
    .from('pages')
    .delete()
    .eq('id', input.pageId)
    .eq('workspace_id', input.workspaceId)

  return { error: error ? error.message : null }
}

export async function fetchPageComments(
  client: SupabaseClient,
  workspaceId: string,
  pageId: string
): Promise<{ data: PageCommentRecord[]; error: string | null }> {
  if (!workspaceId || !pageId) {
    return { data: [], error: 'Workspace ID and Page ID are required.' }
  }
  if (!isValidUuid(workspaceId) || !isValidUuid(pageId)) {
    return { data: [], error: 'Invalid workspace or page ID.' }
  }

  const { data, error } = await client
    .from('page_comments')
    .select('id, page_id, workspace_id, author_id, content, created_at')
    .eq('workspace_id', workspaceId)
    .eq('page_id', pageId)
    .order('created_at', { ascending: true })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((c) => ({
      id: c.id,
      pageId: c.page_id,
      workspaceId: c.workspace_id,
      authorId: c.author_id,
      content: c.content,
      createdAt: c.created_at,
    })),
    error: null,
  }
}

export async function createPageComment(
  client: SupabaseClient,
  input: { workspaceId: string; pageId: string; authorId: string; content: string }
): Promise<{ data: PageCommentRecord | null; error: string | null }> {
  if (!input.workspaceId || !input.pageId || !input.authorId) {
    return { data: null, error: 'Workspace, page, and user authentication are required.' }
  }
  if (!isValidUuid(input.workspaceId) || !isValidUuid(input.pageId)) {
    return { data: null, error: 'Invalid workspace or page ID.' }
  }
  const clean = input.content.trim()
  if (!clean) return { data: null, error: 'Comment cannot be empty.' }

  const { data, error } = await client
    .from('page_comments')
    .insert({
      workspace_id: input.workspaceId,
      page_id: input.pageId,
      author_id: input.authorId,
      content: clean,
    })
    .select('id, page_id, workspace_id, author_id, content, created_at')
    .single()

  if (error || !data) return { data: null, error: error?.message ?? 'Failed to post comment.' }

  return {
    data: {
      id: data.id,
      pageId: data.page_id,
      workspaceId: data.workspace_id,
      authorId: data.author_id,
      content: data.content,
      createdAt: data.created_at,
    },
    error: null,
  }
}

export async function updatePageComment(
  client: SupabaseClient,
  input: { workspaceId: string; pageId: string; commentId: string; authorId: string; content: string }
): Promise<{ error: string | null }> {
  if (!input.workspaceId || !input.pageId || !input.commentId || !input.authorId) {
    return { error: 'Workspace, page, comment, and user authentication are required.' }
  }
  const clean = input.content.trim()
  if (!clean) return { error: 'Comment cannot be empty.' }

  const { error } = await client
    .from('page_comments')
    .update({ content: clean })
    .eq('id', input.commentId)
    .eq('page_id', input.pageId)
    .eq('workspace_id', input.workspaceId)
    .eq('author_id', input.authorId)

  return { error: error ? error.message : null }
}

export async function deletePageComment(
  client: SupabaseClient,
  input: { workspaceId: string; pageId: string; commentId: string; authorId: string }
): Promise<{ error: string | null }> {
  if (!input.workspaceId || !input.pageId || !input.commentId || !input.authorId) {
    return { error: 'Workspace, page, comment, and user authentication are required.' }
  }

  const { error } = await client
    .from('page_comments')
    .delete()
    .eq('id', input.commentId)
    .eq('page_id', input.pageId)
    .eq('workspace_id', input.workspaceId)
    .eq('author_id', input.authorId)

  return { error: error ? error.message : null }
}

export async function fetchPageVersions(
  client: SupabaseClient,
  workspaceId: string,
  pageId: string
): Promise<{ data: PageVersionRecord[]; error: string | null }> {
  if (!workspaceId || !pageId) {
    return { data: [], error: 'Workspace ID and Page ID are required.' }
  }
  if (!isValidUuid(workspaceId) || !isValidUuid(pageId)) {
    return { data: [], error: 'Invalid workspace or page ID.' }
  }

  const { data, error } = await client
    .from('page_versions')
    .select('id, page_id, workspace_id, title, content, saved_by, created_at')
    .eq('workspace_id', workspaceId)
    .eq('page_id', pageId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((v) => ({
      id: v.id,
      pageId: v.page_id,
      workspaceId: v.workspace_id,
      title: v.title,
      content: v.content,
      savedBy: v.saved_by,
      createdAt: v.created_at,
    })),
    error: null,
  }
}

export async function savePageWithVersioning(
  client: SupabaseClient,
  input: { workspaceId: string; pageId: string; title: string; content: string }
): Promise<{ updatedAt: string | null; error: string | null }> {
  if (!input.workspaceId || !input.pageId) {
    return { updatedAt: null, error: 'Workspace ID and Page ID are required.' }
  }
  if (!isValidUuid(input.workspaceId) || !isValidUuid(input.pageId)) {
    return { updatedAt: null, error: 'Invalid workspace or page ID.' }
  }

  const { data, error } = await client.rpc('save_page_with_versioning', {
    p_workspace_id: input.workspaceId,
    p_page_id: input.pageId,
    p_title: input.title,
    p_content: input.content,
  })

  if (error) return { updatedAt: null, error: error.message }
  return { updatedAt: (data as string) ?? new Date().toISOString(), error: null }
}

export async function restorePageVersion(
  client: SupabaseClient,
  input: { workspaceId: string; pageId: string; versionId: string }
): Promise<{ data: { title: string; content: string; updatedAt: string } | null; error: string | null }> {
  if (!input.workspaceId || !input.pageId || !input.versionId) {
    return { data: null, error: 'Workspace ID, Page ID, and Version ID are required.' }
  }
  if (!isValidUuid(input.workspaceId) || !isValidUuid(input.pageId) || !isValidUuid(input.versionId)) {
    return { data: null, error: 'Invalid workspace, page, or version ID.' }
  }

  const { data, error } = await client.rpc('restore_page_version', {
    p_workspace_id: input.workspaceId,
    p_page_id: input.pageId,
    p_version_id: input.versionId,
  })

  if (error) return { data: null, error: error.message }
  const row = Array.isArray(data) ? data[0] : data
  if (!row) return { data: null, error: 'Restore returned no data.' }

  return {
    data: {
      title: row.title as string,
      content: row.content as string,
      updatedAt: row.updated_at as string,
    },
    error: null,
  }
}
