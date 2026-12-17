import type { SupabaseClient } from '@supabase/supabase-js'

export interface VerifiedApiKey {
  id: string
  workspaceId: string
  createdBy: string
  scopes: string[]
}

const KEY_FORMAT_REGEX = /^ks_live_[0-9a-f]{32}$/i

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function validateBearerToken(
  authHeader: string | null
): { token: string | null; code?: string; message?: string; status?: number } {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      token: null,
      code: 'MISSING_API_KEY',
      message: 'Authorization header with Bearer API key is required.',
      status: 401,
    }
  }

  const token = authHeader.slice('Bearer '.length).trim()
  if (!KEY_FORMAT_REGEX.test(token)) {
    return {
      token: null,
      code: 'MALFORMED_API_KEY',
      message: 'API key format is invalid.',
      status: 401,
    }
  }

  return { token }
}

export async function authenticateApiKey(
  client: SupabaseClient,
  authHeader: string | null
): Promise<{ key: VerifiedApiKey | null; code?: string; message?: string; status?: number }> {
  const validated = validateBearerToken(authHeader)
  if (!validated.token) {
    return {
      key: null,
      code: validated.code,
      message: validated.message,
      status: validated.status,
    }
  }

  const keyHash = await sha256Hex(validated.token)

  const { data, error } = await client
    .from('api_keys')
    .select('id, workspace_id, created_by, scopes, expires_at, revoked_at')
    .eq('key_hash', keyHash)
    .maybeSingle()

  if (error) {
    console.error('[karyasetu-api] api_keys_lookup_error', {
      code: error.code ?? null,
      message: error.message,
    })
    return {
      key: null,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Authentication service is temporarily unavailable.',
      status: 503,
    }
  }

  if (!data) {
    return {
      key: null,
      code: 'INVALID_API_KEY',
      message: 'API key is invalid.',
      status: 401,
    }
  }

  if (data.revoked_at) {
    return {
      key: null,
      code: 'REVOKED_API_KEY',
      message: 'API key has been revoked.',
      status: 401,
    }
  }

  if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) {
    return {
      key: null,
      code: 'EXPIRED_API_KEY',
      message: 'API key has expired.',
      status: 401,
    }
  }

  // Best-effort last_used_at update (never block request on timestamp write)
  void client
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', data.id)

  return {
    key: {
      id: data.id as string,
      workspaceId: data.workspace_id as string,
      createdBy: data.created_by as string,
      scopes: Array.isArray(data.scopes) ? (data.scopes as string[]) : [],
    },
  }
}
