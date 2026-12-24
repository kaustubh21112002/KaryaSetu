import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { authenticateApiKey, validateBearerToken } from './auth'
import {
  checkLayeredRateLimit,
  RateLimiterDO,
  type RateLimiterNamespace,
} from './rateLimit'
import { jsonError } from './response'
import { handleHealth } from './routes/health'
import { handleCreateProject, handleGetProjects } from './routes/projects'
import { handleCreateTask, handleGetTasks, handlePatchTask } from './routes/tasks'
import { handleGetWorkspaces } from './routes/workspaces'
import { handleOtpCheck, handleOtpExchange, handleOtpStart } from './routes/authOtp'

export { RateLimiterDO }

export interface WorkerEnv {
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  TWILIO_ACCOUNT_SID?: string
  TWILIO_AUTH_TOKEN?: string
  TWILIO_VERIFY_SERVICE_SID?: string
  OPENWA_OTP_URL?: string
  OPENWA_OTP_APP_ID?: string
  OPENWA_OTP_API_KEY?: string
  CONSENT_HASH_KEY?: string
  RATE_LIMITER?: RateLimiterNamespace
  ALLOWED_ORIGINS?: string
  ENVIRONMENT?: string
}

export type SupabaseClientFactory = (url: string, serviceRoleKey: string) => SupabaseClient

const defaultClientFactory: SupabaseClientFactory = (url, key) =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

function getCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin')
  if (!origin) return {}

  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)

  if (!allowed.includes(origin)) {
    return { Vary: 'Origin' }
  }

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function withCors(response: Response, corsHeaders: Record<string, string>): Response {
  if (Object.keys(corsHeaders).length === 0) return response
  const headers = new Headers(response.headers)
  for (const [k, v] of Object.entries(corsHeaders)) {
    headers.set(k, v)
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

async function logApiRequest(
  client: SupabaseClient,
  entry: {
    workspaceId: string
    apiKeyId: string
    endpoint: string
    method: string
    statusCode: number
  }
): Promise<void> {
  try {
    await client.from('api_request_logs').insert({
      workspace_id: entry.workspaceId,
      api_key_id: entry.apiKeyId,
      endpoint: entry.endpoint,
      method: entry.method,
      status_code: entry.statusCode,
    })
  } catch {
    // Logging failure must never break API response or leak internals
  }
}

export async function handleApiRequest(
  request: Request,
  env: WorkerEnv,
  clientFactory: SupabaseClientFactory = defaultClientFactory
): Promise<Response> {
  const requestId = crypto.randomUUID()
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method.toUpperCase()
  const corsHeaders = getCorsHeaders(request, env)

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  if (method === 'GET' && path === '/v1/health') {
    return withCors(handleHealth(requestId), corsHeaders)
  }

  if (method === 'POST' && path === '/v1/auth/otp/start') {
    return withCors(await handleOtpStart(request, env, requestId), corsHeaders)
  }

  if (method === 'POST' && path === '/v1/auth/otp/check') {
    return withCors(await handleOtpCheck(request, env, clientFactory, requestId), corsHeaders)
  }

  if (method === 'POST' && path === '/v1/auth/otp/exchange') {
    return withCors(await handleOtpExchange(request, env, clientFactory, requestId), corsHeaders)
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return withCors(
      jsonError('SERVER_MISCONFIGURED', 'API gateway is not configured.', requestId, 500),
      corsHeaders
    )
  }

  const authHeader = request.headers.get('Authorization')
  const tokenCheck = validateBearerToken(authHeader)
  if (!tokenCheck.token) {
    return withCors(
      jsonError(
        tokenCheck.code ?? 'UNAUTHORIZED',
        tokenCheck.message ?? 'Unauthorized.',
        requestId,
        tokenCheck.status ?? 401
      ),
      corsHeaders
    )
  }

  let client: SupabaseClient
  try {
    client = clientFactory(env.SUPABASE_URL.trim(), env.SUPABASE_SERVICE_ROLE_KEY.trim())
  } catch (err) {
    console.error('[karyasetu-api] client_init_error', {
      message: err instanceof Error ? err.message : 'unknown',
    })
    return withCors(
      jsonError('AUTH_SERVICE_UNAVAILABLE', 'Authentication service is temporarily unavailable.', requestId, 503),
      corsHeaders
    )
  }

  const authResult = await authenticateApiKey(client, authHeader)
  if (!authResult.key) {
    return withCors(
      jsonError(
        authResult.code ?? 'UNAUTHORIZED',
        authResult.message ?? 'Unauthorized.',
        requestId,
        authResult.status ?? 401
      ),
      corsHeaders
    )
  }

  const verifiedKey = authResult.key
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  const rateLimit = await checkLayeredRateLimit(env.RATE_LIMITER, {
    apiKeyId: verifiedKey.id,
    workspaceId: verifiedKey.workspaceId,
    ip,
    enforceStrict: env.ENVIRONMENT === 'production',
  })

  if (!rateLimit.allowed) {
    const status = rateLimit.unavailable ? 503 : 429
    const code = rateLimit.unavailable ? 'RATE_LIMIT_UNAVAILABLE' : 'RATE_LIMITED'
    const message = rateLimit.unavailable
      ? 'Rate limiting service is temporarily unavailable.'
      : 'Too many requests. Please retry later.'
    const res = withCors(
      jsonError(code, message, requestId, status, {
        'Retry-After': String(rateLimit.retryAfterSeconds),
      }),
      corsHeaders
    )
    await logApiRequest(client, {
      workspaceId: verifiedKey.workspaceId,
      apiKeyId: verifiedKey.id,
      endpoint: path,
      method,
      statusCode: status,
    })
    return res
  }

  let response: Response
  try {
    if (method === 'GET' && path === '/v1/workspaces') {
      response = await handleGetWorkspaces(client, verifiedKey, requestId)
    } else if (method === 'GET' && path === '/v1/projects') {
      response = await handleGetProjects(client, verifiedKey, url, requestId)
    } else if (method === 'POST' && path === '/v1/projects') {
      response = await handleCreateProject(client, verifiedKey, request, requestId)
    } else if (method === 'GET' && path === '/v1/tasks') {
      response = await handleGetTasks(client, verifiedKey, url, requestId)
    } else if (method === 'POST' && path === '/v1/tasks') {
      response = await handleCreateTask(client, verifiedKey, request, requestId)
    } else if (method === 'PATCH' && path.startsWith('/v1/tasks/')) {
      const taskId = path.slice('/v1/tasks/'.length)
      response = await handlePatchTask(client, verifiedKey, taskId, request, requestId)
    } else {
      response = jsonError('NOT_FOUND', 'Endpoint not found.', requestId, 404)
    }
  } catch {
    response = jsonError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500)
  }

  await logApiRequest(client, {
    workspaceId: verifiedKey.workspaceId,
    apiKeyId: verifiedKey.id,
    endpoint: path,
    method,
    statusCode: response.status,
  })

  return withCors(response, corsHeaders)
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleApiRequest(request, env)
  },
}
