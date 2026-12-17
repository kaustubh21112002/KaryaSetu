import type { SupabaseClient } from '@supabase/supabase-js'
import { canManageWorkspace, type WorkspaceRole } from '@/features/workspaces/workspacePermissions'

export const ALLOWED_API_SCOPES = [
  'workspaces:read',
  'projects:read',
  'projects:write',
  'tasks:read',
  'tasks:write',
  'messages:write',
  'notifications:write',
] as const

export type ApiScope = (typeof ALLOWED_API_SCOPES)[number]

export interface WorkspaceApiKey {
  id: string
  workspaceId: string
  name: string
  keyPrefix: string
  scopes: ApiScope[]
  expiresAt: string | null
  revokedAt: string | null
  lastUsedAt: string | null
  createdAt: string
}

export function validateApiKeyScopes(scopes: string[]): scopes is ApiScope[] {
  if (scopes.length === 0) return false
  return scopes.every((s) => (ALLOWED_API_SCOPES as readonly string[]).includes(s))
}

export function generateApiKeyToken(): { plaintext: string; prefix: string } {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  const plaintext = `ks_live_${hex}`
  return { plaintext, prefix: plaintext.slice(0, 16) }
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function fetchWorkspaceApiKeys(
  client: SupabaseClient,
  workspaceId: string
): Promise<{ data: WorkspaceApiKey[]; error: string | null }> {
  if (!workspaceId) return { data: [], error: 'Workspace ID is required.' }

  const { data, error } = await client
    .from('api_keys')
    .select('id, workspace_id, name, key_prefix, scopes, expires_at, revoked_at, last_used_at, created_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  return {
    data: (data ?? []).map((k) => ({
      id: k.id,
      workspaceId: k.workspace_id,
      name: k.name,
      keyPrefix: k.key_prefix,
      scopes: k.scopes as ApiScope[],
      expiresAt: k.expires_at,
      revokedAt: k.revoked_at,
      lastUsedAt: k.last_used_at,
      createdAt: k.created_at,
    })),
    error: null,
  }
}

export async function createWorkspaceApiKey(
  client: SupabaseClient,
  input: {
    workspaceId: string
    userId: string
    role: WorkspaceRole | null
    name: string
    scopes: string[]
    expiresAt?: string | null
  }
): Promise<{ data: WorkspaceApiKey | null; plaintextKey: string | null; error: string | null }> {
  if (!input.workspaceId || !input.userId) {
    return { data: null, plaintextKey: null, error: 'Workspace and user authentication are required.' }
  }
  if (!canManageWorkspace(input.role)) {
    return { data: null, plaintextKey: null, error: 'Only workspace owners or admins can create API keys.' }
  }
  const cleanName = input.name.trim()
  if (cleanName.length < 2) {
    return { data: null, plaintextKey: null, error: 'Integration name must be at least 2 characters.' }
  }
  if (!validateApiKeyScopes(input.scopes)) {
    return { data: null, plaintextKey: null, error: 'Select at least one valid permission scope.' }
  }

  const { plaintext, prefix } = generateApiKeyToken()
  const keyHash = await sha256Hex(plaintext)

  const { data, error } = await client
    .from('api_keys')
    .insert({
      workspace_id: input.workspaceId,
      name: cleanName,
      key_prefix: prefix,
      key_hash: keyHash,
      scopes: input.scopes,
      expires_at: input.expiresAt || null,
      created_by: input.userId,
    })
    .select('id, workspace_id, name, key_prefix, scopes, expires_at, revoked_at, last_used_at, created_at')
    .single()

  if (error || !data) {
    return { data: null, plaintextKey: null, error: error?.message ?? 'Failed to create API key.' }
  }

  return {
    data: {
      id: data.id,
      workspaceId: data.workspace_id,
      name: data.name,
      keyPrefix: data.key_prefix,
      scopes: data.scopes as ApiScope[],
      expiresAt: data.expires_at,
      revokedAt: data.revoked_at,
      lastUsedAt: data.last_used_at,
      createdAt: data.created_at,
    },
    plaintextKey: plaintext,
    error: null,
  }
}

export async function revokeWorkspaceApiKey(
  client: SupabaseClient,
  input: {
    workspaceId: string
    keyId: string
    role: WorkspaceRole | null
  }
): Promise<{ error: string | null }> {
  if (!input.workspaceId || !input.keyId) {
    return { error: 'Workspace ID and Key ID are required.' }
  }
  if (!canManageWorkspace(input.role)) {
    return { error: 'Only workspace owners or admins can revoke API keys.' }
  }

  const { error } = await client
    .from('api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', input.keyId)
    .eq('workspace_id', input.workspaceId)

  return { error: error ? error.message : null }
}
