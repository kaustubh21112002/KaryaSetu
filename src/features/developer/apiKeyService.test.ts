import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createWorkspaceApiKey,
  fetchWorkspaceApiKeys,
  generateApiKeyToken,
  revokeWorkspaceApiKey,
  sha256Hex,
  validateApiKeyScopes,
} from './apiKeyService'

function createMockClient(overrides: Record<string, unknown> = {}) {
  return {
    from: vi.fn(() => overrides),
  } as unknown as SupabaseClient
}

describe('apiKeyService', () => {
  it('generates high-entropy keys with prefix and hashes them with SHA-256', async () => {
    const { plaintext, prefix } = generateApiKeyToken()
    expect(plaintext.startsWith('ks_live_')).toBe(true)
    expect(plaintext.length).toBe(40)
    expect(prefix).toBe(plaintext.slice(0, 16))

    const hash = await sha256Hex(plaintext)
    expect(hash).toHaveLength(64)
    expect(hash).not.toBe(plaintext)
  })

  it('validates permission scopes', () => {
    expect(validateApiKeyScopes(['tasks:read', 'tasks:write'])).toBe(true)
    expect(validateApiKeyScopes([])).toBe(false)
    expect(validateApiKeyScopes(['admin:all'])).toBe(false)
  })

  it('rejects API key creation from non-admin/non-owner roles', async () => {
    const client = createMockClient()
    const res = await createWorkspaceApiKey(client, {
      workspaceId: 'ws-1',
      userId: 'usr-1',
      role: 'member',
      name: 'ERP Sync',
      scopes: ['tasks:read'],
    })
    expect(res.data).toBeNull()
    expect(res.plaintextKey).toBeNull()
    expect(res.error).toBe('Only workspace owners or admins can create API keys.')
  })

  it('rejects missing workspaceId when fetching or revoking keys', async () => {
    const client = createMockClient()
    const fetchRes = await fetchWorkspaceApiKeys(client, '')
    const revokeRes = await revokeWorkspaceApiKey(client, {
      workspaceId: '',
      keyId: 'key-1',
      role: 'owner',
    })
    expect(fetchRes.error).toBe('Workspace ID is required.')
    expect(revokeRes.error).toBe('Workspace ID and Key ID are required.')
  })

  it('stores only key_hash and key_prefix (never plaintext) and returns plaintext once', async () => {
    const insertMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'k-1',
            workspace_id: 'ws-1',
            name: 'Tally Connector',
            key_prefix: 'ks_live_12345678',
            scopes: ['tasks:read'],
            expires_at: null,
            revoked_at: null,
            last_used_at: null,
            created_at: '2026-12-03T00:00:00Z',
          },
          error: null,
        }),
      }),
    })

    const client = createMockClient({ insert: insertMock })
    const res = await createWorkspaceApiKey(client, {
      workspaceId: 'ws-1',
      userId: 'usr-1',
      role: 'owner',
      name: 'Tally Connector',
      scopes: ['tasks:read'],
    })

    expect(res.error).toBeNull()
    expect(res.plaintextKey?.startsWith('ks_live_')).toBe(true)
    const insertedPayload = insertMock.mock.calls[0][0] as Record<string, unknown>
    expect(insertedPayload.key_hash).toHaveLength(64)
    expect(insertedPayload.key_hash).not.toBe(res.plaintextKey)
  })
})
