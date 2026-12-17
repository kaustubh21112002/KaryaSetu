import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { handleApiRequest, RateLimiterDO, type WorkerEnv } from './index'

const WS_A = '11111111-1111-4111-8111-111111111111'
const USER_1 = '22222222-2222-4222-8222-222222222222'
const PROJ_1 = '33333333-3333-4333-8333-333333333333'
const TASK_1 = '44444444-4444-4444-8444-444444444444'
const VALID_TOKEN = 'ks_live_0123456789abcdef0123456789abcdef'

function makeEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  return {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    ...overrides,
  }
}

function makeMockSupabase(options: {
  keyRow?: Record<string, unknown> | null
  projects?: Array<Record<string, unknown>>
  projectRow?: Record<string, unknown> | null
  memberRow?: Record<string, unknown> | null
  taskRow?: Record<string, unknown> | null
  logInsert?: ReturnType<typeof vi.fn>
} = {}) {
  const logInsert = options.logInsert ?? vi.fn().mockResolvedValue({ error: null })

  const client = {
    from: vi.fn((table: string) => {
      if (table === 'api_keys') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
          maybeSingle: vi.fn().mockResolvedValue({ data: options.keyRow ?? null, error: null }),
        }
      }
      if (table === 'api_request_logs') {
        return { insert: logInsert }
      }
      if (table === 'workspaces') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: WS_A, name: 'Acme', slug: 'acme', created_at: '2026-01-01T00:00:00Z' },
            error: null,
          }),
        }
      }
      if (table === 'projects') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          range: vi.fn().mockResolvedValue({ data: options.projects ?? [], error: null }),
          maybeSingle: vi.fn().mockResolvedValue({ data: options.projectRow ?? null, error: null }),
        }
      }
      if (table === 'workspace_members') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: options.memberRow ?? null, error: null }),
        }
      }
      if (table === 'tasks') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          update: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: options.taskRow ?? null, error: null }),
        }
      }
      return {}
    }),
  }

  return { client: client as unknown as SupabaseClient, logInsert }
}

describe('KaryaSetu Public API Gateway (/v1)', () => {
  it('returns 200 on GET /v1/health without auth', async () => {
    const res = await handleApiRequest(new Request('https://api.example.com/v1/health'), {})
    expect(res.status).toBe(200)
    const json = (await res.json()) as { success: boolean; data: { status: string } }
    expect(json.success).toBe(true)
    expect(json.data.status).toBe('ok')
  })

  it('returns 500 when Worker secrets are missing', async () => {
    const res = await handleApiRequest(new Request('https://api.example.com/v1/workspaces'), {})
    expect(res.status).toBe(500)
    const json = (await res.json()) as { error: { code: string } }
    expect(json.error.code).toBe('SERVER_MISCONFIGURED')
  })

  it('rejects invalid, revoked, and expired API keys with 401', async () => {
    const { client: unknownClient } = makeMockSupabase({ keyRow: null })
    const r1 = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv(),
      () => unknownClient
    )
    expect(r1.status).toBe(401)

    const { client: revokedClient } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['workspaces:read'], revoked_at: '2026-01-01T00:00:00Z' },
    })
    const r2 = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv(),
      () => revokedClient
    )
    expect(r2.status).toBe(401)

    const { client: expiredClient } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['workspaces:read'], expires_at: '2020-01-01T00:00:00Z' },
    })
    const r3 = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv(),
      () => expiredClient
    )
    expect(r3.status).toBe(401)
  })

  it('returns 403 on insufficient scope and logs the request', async () => {
    const logInsert = vi.fn().mockResolvedValue({ error: null })
    const { client } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['tasks:read'] },
      logInsert,
    })

    const res = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv(),
      () => client
    )

    expect(res.status).toBe(403)
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ workspace_id: WS_A, api_key_id: 'k1', status_code: 403 })
    )
  })

  it('returns 404 when creating task with project outside verified workspace or invalid assignee', async () => {
    const { client: noProjClient } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['tasks:write'] },
      projectRow: null,
    })
    const r1 = await handleApiRequest(
      new Request('https://api.example.com/v1/tasks', {
        method: 'POST',
        headers: { Authorization: `Bearer ${VALID_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Test Task', project_id: PROJ_1 }),
      }),
      makeEnv(),
      () => noProjClient
    )
    expect(r1.status).toBe(404)

    const { client: badAssigneeClient } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['tasks:write'] },
      projectRow: { id: PROJ_1 },
      memberRow: null,
    })
    const r2 = await handleApiRequest(
      new Request('https://api.example.com/v1/tasks', {
        method: 'POST',
        headers: { Authorization: `Bearer ${VALID_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Test Task', project_id: PROJ_1, assignee_id: USER_1 }),
      }),
      makeEnv(),
      () => badAssigneeClient
    )
    expect(r2.status).toBe(400)
  })

  it('returns 404 when patching a task outside the verified workspace', async () => {
    const { client } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['tasks:write'] },
      taskRow: null,
    })

    const res = await handleApiRequest(
      new Request(`https://api.example.com/v1/tasks/${TASK_1}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${VALID_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Done' }),
      }),
      makeEnv(),
      () => client
    )
    expect(res.status).toBe(404)
  })

  it('returns 429 with Retry-After when rate limit is exceeded and 503 when production rate limiter is missing', async () => {
    const { client } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['workspaces:read'] },
    })

    const doInstance = new RateLimiterDO()
    const namespace = {
      idFromName: vi.fn().mockReturnValue('id'),
      get: vi.fn().mockReturnValue({
        fetch: (_url: RequestInfo | URL, init?: RequestInit) =>
          doInstance.fetch(new Request('https://rate-limiter.internal/check', init)),
      }),
    }

    // 120th request allowed, 121st blocked
    for (let i = 0; i < 120; i++) {
      const ok = await handleApiRequest(
        new Request('https://api.example.com/v1/workspaces', {
          headers: { Authorization: `Bearer ${VALID_TOKEN}` },
        }),
        makeEnv({ RATE_LIMITER: namespace }),
        () => client
      )
      expect(ok.status).toBe(200)
    }

    const blocked = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv({ RATE_LIMITER: namespace }),
      () => client
    )
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()

    const unavailable = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv({ ENVIRONMENT: 'production' }),
      () => client
    )
    expect(unavailable.status).toBe(503)
  })

  it('enforces CORS allowlist on OPTIONS preflight and rejects unapproved origins', async () => {
    const env = makeEnv({ ALLOWED_ORIGINS: 'https://app.karyasetu.in' })

    const okPreflight = await handleApiRequest(
      new Request('https://api.example.com/v1/projects', {
        method: 'OPTIONS',
        headers: { Origin: 'https://app.karyasetu.in' },
      }),
      env
    )
    expect(okPreflight.status).toBe(204)
    expect(okPreflight.headers.get('Access-Control-Allow-Origin')).toBe('https://app.karyasetu.in')

    const badPreflight = await handleApiRequest(
      new Request('https://api.example.com/v1/projects', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example.com' },
      }),
      env
    )
    expect(badPreflight.status).toBe(204)
    expect(badPreflight.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('returns 415 for non-JSON Content-Type, 413 for oversized body, and 400 for unexpected fields', async () => {
    const { client } = makeMockSupabase({
      keyRow: { id: 'k1', workspace_id: WS_A, created_by: USER_1, scopes: ['projects:write'] },
    })

    const r415 = await handleApiRequest(
      new Request('https://api.example.com/v1/projects', {
        method: 'POST',
        headers: { Authorization: `Bearer ${VALID_TOKEN}`, 'Content-Type': 'text/plain' },
        body: 'hello',
      }),
      makeEnv(),
      () => client
    )
    expect(r415.status).toBe(415)

    const r413 = await handleApiRequest(
      new Request('https://api.example.com/v1/projects', {
        method: 'POST',
        headers: { Authorization: `Bearer ${VALID_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'a'.repeat(70 * 1024) }),
      }),
      makeEnv(),
      () => client
    )
    expect(r413.status).toBe(413)

    const r400 = await handleApiRequest(
      new Request('https://api.example.com/v1/projects', {
        method: 'POST',
        headers: { Authorization: `Bearer ${VALID_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Valid', workspace_id: 'evil-override' }),
      }),
      makeEnv(),
      () => client
    )
    expect(r400.status).toBe(400)
  })

  it('returns 401 for missing, empty, or malformed Bearer tokens before initializing Supabase', async () => {
    const throwingFactory = vi.fn(() => {
      throw new Error('should not initialize client')
    })

    const rMissing = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces'),
      makeEnv(),
      throwingFactory
    )
    expect(rMissing.status).toBe(401)

    const rEmpty = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: 'Bearer ' },
      }),
      makeEnv(),
      throwingFactory
    )
    expect(rEmpty.status).toBe(401)

    const rMalformed = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: 'Bearer bad_token' },
      }),
      makeEnv(),
      throwingFactory
    )
    expect(rMalformed.status).toBe(401)
    expect(throwingFactory).not.toHaveBeenCalled()
  })

  it('returns 503 AUTH_SERVICE_UNAVAILABLE when clientFactory throws or DB lookup fails', async () => {
    const rInitFail = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv(),
      () => {
        throw new Error('Invalid supabaseUrl')
      }
    )
    expect(rInitFail.status).toBe(503)

    const dbErrClient = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: 'connection refused' } }),
      }),
    } as unknown as SupabaseClient

    const rDbFail = await handleApiRequest(
      new Request('https://api.example.com/v1/workspaces', {
        headers: { Authorization: `Bearer ${VALID_TOKEN}` },
      }),
      makeEnv(),
      () => dbErrClient
    )
    expect(rDbFail.status).toBe(503)
  })
})
