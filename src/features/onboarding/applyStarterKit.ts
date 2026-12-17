import type { SupabaseClient } from '@supabase/supabase-js'
import { createWorkspacePage, fetchWorkspacePages } from '@/features/knowledge/knowledgeService'
import { createWorkspaceChannel, fetchWorkspaceChannels } from '@/features/messaging/messagingService'
import { STARTER_KIT } from '@/features/onboarding/starterKits'
import { createWorkspaceProject, fetchWorkspaceProjects } from '@/features/projects/projectTaskService'

function isDuplicateError(error: string): boolean {
  const lower = error.toLowerCase()
  return lower.includes('duplicate') || lower.includes('23505')
}

export async function applyStarterKit(
  workspaceId: string,
  userId: string,
  client: SupabaseClient
): Promise<{ created: string[]; skipped: string[] }> {
  const created: string[] = []
  const skipped: string[] = []

  const [channelsRes, projectsRes, pagesRes] = await Promise.all([
    fetchWorkspaceChannels(client, workspaceId),
    fetchWorkspaceProjects(client, workspaceId),
    fetchWorkspacePages(client, workspaceId),
  ])

  if (channelsRes.error) {
    throw new Error(`Starter kit failed reading channels: ${channelsRes.error}`)
  }
  if (projectsRes.error) {
    throw new Error(`Starter kit failed reading projects: ${projectsRes.error}`)
  }
  if (pagesRes.error) {
    throw new Error(`Starter kit failed reading pages: ${pagesRes.error}`)
  }

  const existingChannels = new Set((channelsRes.data ?? []).map((c) => c.name.trim().toLowerCase()))
  const existingProjects = new Set((projectsRes.data ?? []).map((p) => p.name.trim().toLowerCase()))
  const existingPages = new Set((pagesRes.data ?? []).map((p) => p.title.trim().toLowerCase()))

  for (const channel of STARTER_KIT.channels) {
    if (existingChannels.has(channel.name.toLowerCase())) {
      skipped.push(channel.name)
      continue
    }
    const res = await createWorkspaceChannel(client, {
      workspaceId,
      userId,
      name: channel.name,
      description: channel.description,
    })
    if (res.error) {
      if (isDuplicateError(res.error)) {
        skipped.push(channel.name)
        continue
      }
      throw new Error(`Starter kit failed on "${channel.name}": ${res.error}`)
    }
    created.push(channel.name)
  }

  for (const project of STARTER_KIT.projects) {
    if (existingProjects.has(project.name.toLowerCase())) {
      skipped.push(project.name)
      continue
    }
    const res = await createWorkspaceProject(client, {
      workspaceId,
      userId,
      name: project.name,
      description: project.description,
    })
    if (res.error) {
      if (isDuplicateError(res.error)) {
        skipped.push(project.name)
        continue
      }
      throw new Error(`Starter kit failed on "${project.name}": ${res.error}`)
    }
    created.push(project.name)
  }

  for (const page of STARTER_KIT.knowledgePages) {
    if (existingPages.has(page.title.toLowerCase())) {
      skipped.push(page.title)
      continue
    }
    const res = await createWorkspacePage(client, {
      workspaceId,
      userId,
      title: page.title,
      collection: page.collection,
      content: page.content,
    })
    if (res.error || !res.data) {
      const errMsg = res.error ?? 'Failed to create page.'
      if (isDuplicateError(errMsg)) {
        skipped.push(page.title)
        continue
      }
      throw new Error(`Starter kit failed on "${page.title}": ${errMsg}`)
    }
    created.push(page.title)
  }

  return { created, skipped }
}
