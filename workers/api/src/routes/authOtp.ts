import type { WorkerEnv, SupabaseClientFactory } from '../index'
import { jsonError, jsonSuccess } from '../response'

export const INDIAN_E164_REGEX = /^\+91[6-9]\d{9}$/
const OTP_CODE_REGEX = /^\d{6}$/
const OTP_WINDOW_SECONDS = 600
const OTP_START_LIMIT = 3
const OTP_CHECK_LIMIT = 5

export function validateIndianE164Phone(phone: string): boolean {
  return INDIAN_E164_REGEX.test(phone.trim())
}

export function maskPhoneLast4(phone: string): string {
  const clean = phone.trim()
  return clean.length >= 4 ? `***${clean.slice(-4)}` : '***'
}

async function enforceOtpRateLimit(
  env: WorkerEnv,
  key: string,
  limit: number
): Promise<{ allowed: boolean; retryAfterSeconds: number; unavailable?: boolean }> {
  if (!env.RATE_LIMITER) {
    if (env.ENVIRONMENT === 'production') {
      return { allowed: false, retryAfterSeconds: OTP_WINDOW_SECONDS, unavailable: true }
    }
    return { allowed: true, retryAfterSeconds: 0 }
  }

  try {
    const id = env.RATE_LIMITER.idFromName(key)
    const stub = env.RATE_LIMITER.get(id)
    const res = await stub.fetch('https://rate-limiter/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, limit, windowSeconds: OTP_WINDOW_SECONDS }),
    })
    if (!res.ok) {
      return { allowed: false, retryAfterSeconds: OTP_WINDOW_SECONDS, unavailable: true }
    }
    const data = (await res.json()) as { allowed: boolean; retryAfterSeconds?: number }
    return { allowed: data.allowed, retryAfterSeconds: data.retryAfterSeconds ?? OTP_WINDOW_SECONDS }
  } catch {
    return { allowed: false, retryAfterSeconds: OTP_WINDOW_SECONDS, unavailable: true }
  }
}

function withNoStore(res: Response): Response {
  const headers = new Headers(res.headers)
  headers.set('Cache-Control', 'no-store')
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
}

async function hmacSha256Hex(secret: string, value: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value))
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function handleOtpStart(
  request: Request,
  env: WorkerEnv,
  requestId = 'otp-start',
  fetchFn: typeof fetch = fetch
): Promise<Response> {
  let body: { phone?: string }
  try {
    body = (await request.json()) as { phone?: string }
  } catch {
    return jsonError('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400)
  }

  const phone = (body.phone ?? '').trim()
  if (!validateIndianE164Phone(phone)) {
    return jsonError(
      'INVALID_PHONE',
      'Phone number must be a valid Indian mobile number in E.164 format (+91 followed by 10 digits starting with 6-9).',
      requestId,
      400
    )
  }

  const rate = await enforceOtpRateLimit(env, `otp-start:${phone}`, OTP_START_LIMIT)
  if (rate.unavailable) {
    return jsonError('RATE_LIMITER_UNAVAILABLE', 'Rate limiting service is unavailable.', requestId, 503)
  }
  if (!rate.allowed) {
    return jsonError('RATE_LIMITED', 'Too many OTP requests. Please wait 10 minutes before trying again.', requestId, 429)
  }

  const {
    OPENWA_OTP_URL,
    OPENWA_OTP_APP_ID,
    OPENWA_OTP_API_KEY,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_VERIFY_SERVICE_SID,
  } = env

  if (OPENWA_OTP_URL && OPENWA_OTP_APP_ID && OPENWA_OTP_API_KEY) {
    const waBase = OPENWA_OTP_URL.replace(/\/+$/, '')
    const waPhone = phone.replace(/^\+/, '')
    try {
      const waRes = await fetchFn(
        `${waBase}/api/v1/apps/${encodeURIComponent(OPENWA_OTP_APP_ID)}/send-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': OPENWA_OTP_API_KEY,
          },
          body: JSON.stringify({ phone: waPhone }),
        }
      )
      if (!waRes.ok) {
        console.error('[karyasetu-api] openwa_otp_start_failed', {
          phone: maskPhoneLast4(phone),
          status: waRes.status,
        })
        return jsonError('OTP_SEND_FAILED', 'Failed to send verification code.', requestId, 502)
      }
      console.info('[karyasetu-api] openwa_otp_start_sent', { phone: maskPhoneLast4(phone) })
      return jsonSuccess({ sent: true }, requestId, 200)
    } catch {
      console.error('[karyasetu-api] openwa_otp_start_error', { phone: maskPhoneLast4(phone) })
      return jsonError('OTP_SERVICE_UNAVAILABLE', 'Phone OTP service is unavailable.', requestId, 503)
    }
  }

  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_VERIFY_SERVICE_SID) {
    return jsonError('OTP_SERVICE_UNAVAILABLE', 'Phone OTP service is not configured.', requestId, 503)
  }

  const authHeader = `Basic ${btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`)}`
  const form = new URLSearchParams({ To: phone, Channel: 'sms' })

  try {
    const twilioRes = await fetchFn(
      `https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/Verifications`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      }
    )

    if (!twilioRes.ok) {
      console.error('[karyasetu-api] twilio_otp_start_failed', {
        phone: maskPhoneLast4(phone),
        status: twilioRes.status,
      })
      return jsonError('OTP_DELIVERY_FAILED', 'Failed to send verification code.', requestId, 502)
    }

    return jsonSuccess({ ok: true, status: 'pending' }, requestId, 200)
  } catch {
    console.error('[karyasetu-api] twilio_otp_start_error', { phone: maskPhoneLast4(phone) })
    return jsonError('OTP_DELIVERY_FAILED', 'Failed to reach verification service.', requestId, 502)
  }
}

export async function handleOtpCheck(
  request: Request,
  env: WorkerEnv,
  clientFactory: SupabaseClientFactory,
  requestId = 'otp-check',
  fetchFn: typeof fetch = fetch
): Promise<Response> {
  let body: {
    phone?: string
    code?: string
    consent?: { granted?: boolean; textVersion?: string; grantedAt?: string }
  }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return jsonError('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400)
  }

  if (body.consent !== undefined) {
    const { granted, textVersion } = body.consent
    if (
      typeof granted !== 'boolean' ||
      typeof textVersion !== 'string' ||
      !textVersion.trim()
    ) {
      return jsonError(
        'INVALID_CONSENT',
        'Consent must include boolean granted and textVersion.',
        requestId,
        400
      )
    }
  }

  const phone = (body.phone ?? '').trim()
  const code = (body.code ?? '').trim()

  if (!validateIndianE164Phone(phone)) {
    return jsonError(
      'INVALID_PHONE',
      'Phone number must be a valid Indian mobile number in E.164 format (+91 followed by 10 digits starting with 6-9).',
      requestId,
      400
    )
  }
  if (!OTP_CODE_REGEX.test(code)) {
    return jsonError('INVALID_CODE', 'Verification code must be 6 digits.', requestId, 400)
  }

  const rate = await enforceOtpRateLimit(env, `otp-check:${phone}`, OTP_CHECK_LIMIT)
  if (rate.unavailable) {
    return jsonError('RATE_LIMITER_UNAVAILABLE', 'Rate limiting service is unavailable.', requestId, 503)
  }
  if (!rate.allowed) {
    return jsonError('RATE_LIMITED', 'Too many verification attempts. Please wait 10 minutes.', requestId, 429)
  }

  const {
    OPENWA_OTP_URL,
    OPENWA_OTP_APP_ID,
    OPENWA_OTP_API_KEY,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_VERIFY_SERVICE_SID,
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
  } = env

  const useOpenWa = Boolean(OPENWA_OTP_URL && OPENWA_OTP_APP_ID && OPENWA_OTP_API_KEY)
  if (!useOpenWa && (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_VERIFY_SERVICE_SID)) {
    return jsonError('OTP_SERVICE_UNAVAILABLE', 'Phone OTP service is not configured.', requestId, 503)
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return jsonError('AUTH_SERVICE_UNAVAILABLE', 'Authentication service is not configured.', requestId, 503)
  }

  try {
    if (useOpenWa) {
      const waBase = (OPENWA_OTP_URL as string).replace(/\/+$/, '')
      const waPhone = phone.replace(/^\+/, '')
      const waRes = await fetchFn(
        `${waBase}/api/v1/apps/${encodeURIComponent(OPENWA_OTP_APP_ID as string)}/verify-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': OPENWA_OTP_API_KEY as string,
          },
          body: JSON.stringify({ phone: waPhone, otp: code }),
        }
      )
      if (!waRes.ok) {
        console.error('[karyasetu-api] openwa_otp_check_failed', {
          phone: maskPhoneLast4(phone),
          status: waRes.status,
        })
        return jsonError('OTP_INVALID_OR_EXPIRED', 'Invalid or expired verification code.', requestId, 401)
      }
    } else {
      const authHeader = `Basic ${btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`)}`
      const form = new URLSearchParams({ To: phone, Code: code })
      const twilioRes = await fetchFn(
        `https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/VerificationCheck`,
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      )

      if (!twilioRes.ok) {
        console.error('[karyasetu-api] twilio_otp_check_failed', {
          phone: maskPhoneLast4(phone),
          status: twilioRes.status,
        })
        return jsonError('OTP_INVALID_OR_EXPIRED', 'Invalid or expired verification code.', requestId, 401)
      }

      const twilioData = (await twilioRes.json()) as { status?: string }
      if (twilioData.status !== 'approved') {
        return jsonError('OTP_INVALID_OR_EXPIRED', 'Invalid or expired verification code.', requestId, 401)
      }
    }

    const supabase = clientFactory(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    const syntheticEmail = `${phone.replace('+', '')}@phone.karyasetu.local`
    let { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: syntheticEmail,
    })

    if (linkError) {
      const { error: createError } = await supabase.auth.admin.createUser({
        phone,
        phone_confirm: true,
        email: syntheticEmail,
        email_confirm: true,
      })
      if (createError && !/already|exists|registered/i.test(createError.message)) {
        return jsonError('USER_CREATION_FAILED', 'Failed to provision user account.', requestId, 502)
      }
      const retry = await supabase.auth.admin.generateLink({
        type: 'magiclink',
        email: syntheticEmail,
      })
      linkData = retry.data
      linkError = retry.error
    }

    if (linkError || !linkData?.properties?.hashed_token) {
      return jsonError('SESSION_CREATION_FAILED', 'Failed to create user session.', requestId, 502)
    }

    if (!env.RATE_LIMITER) {
      return jsonError('TICKET_STORE_UNAVAILABLE', 'Ticket store is unavailable.', requestId, 503)
    }

    const bytes = new Uint8Array(32)
    crypto.getRandomValues(bytes)
    const ticket = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

    const id = env.RATE_LIMITER.idFromName(`otp-ticket:${ticket}`)
    const stub = env.RATE_LIMITER.get(id)
    const storeRes = await stub.fetch('https://rate-limiter/ticket/set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticket,
        hashedToken: linkData.properties.hashed_token,
        phone,
        expiresAt: Date.now() + 60_000,
      }),
    })
    if (!storeRes.ok) {
      return withNoStore(
        jsonError('TICKET_STORE_UNAVAILABLE', 'Failed to store exchange ticket.', requestId, 503)
      )
    }

    if (body.consent !== undefined && linkData.user?.id) {
      if (!env.CONSENT_HASH_KEY) {
        return withNoStore(
          jsonError('CONSENT_HASH_KEY_MISSING', 'Consent hashing key is not configured.', requestId, 503)
        )
      }
      const serverNow = new Date(Date.now()).toISOString()
      const phoneHash = await hmacSha256Hex(env.CONSENT_HASH_KEY, phone)
      const consentPayload = body.consent.granted
        ? {
            user_id: linkData.user.id,
            phone_hash: phoneHash,
            text_version: body.consent.textVersion,
            granted_at: serverNow,
            withdrawn_at: null,
          }
        : {
            user_id: linkData.user.id,
            phone_hash: phoneHash,
            text_version: body.consent.textVersion,
            withdrawn_at: serverNow,
          }
      const { error: consentError } = await supabase
        .from('phone_consents')
        .upsert(consentPayload, { onConflict: 'user_id,text_version' })
      if (consentError) {
        return withNoStore(
          jsonError('CONSENT_WRITE_FAILED', 'Failed to record consent.', requestId, 500)
        )
      }
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ phone: body.consent.granted ? phone : null })
        .eq('id', linkData.user.id)
      if (profileError) {
        return withNoStore(
          jsonError('PROFILE_WRITE_FAILED', 'Failed to update profile.', requestId, 500)
        )
      }
    }

    return withNoStore(
      jsonSuccess(
        {
          ok: true,
          verified: true,
          ticket,
        },
        requestId,
        200
      )
    )
  } catch {
    console.error('[karyasetu-api] twilio_otp_check_error', { phone: maskPhoneLast4(phone) })
    return jsonError('OTP_CHECK_FAILED', 'Failed to verify code.', requestId, 502)
  }
}

export async function handleOtpExchange(
  request: Request,
  env: WorkerEnv,
  clientFactory: SupabaseClientFactory,
  requestId = 'otp-exchange'
): Promise<Response> {
  let body: { ticket?: string; phone?: string }
  try {
    body = (await request.json()) as { ticket?: string; phone?: string }
  } catch {
    return jsonError('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400)
  }

  const ticket = (body.ticket ?? '').trim()
  const phone = (body.phone ?? '').trim()
  if (!/^[a-f0-9]{64}$/.test(ticket)) {
    return jsonError('INVALID_TICKET', 'Invalid exchange ticket.', requestId, 400)
  }
  if (!validateIndianE164Phone(phone)) {
    return jsonError('INVALID_PHONE', 'Invalid phone number.', requestId, 400)
  }

  if (!env.RATE_LIMITER) {
    return jsonError('TICKET_STORE_UNAVAILABLE', 'Ticket store is unavailable.', requestId, 503)
  }

  const id = env.RATE_LIMITER.idFromName(`otp-ticket:${ticket}`)
  const stub = env.RATE_LIMITER.get(id)
  const consumeRes = await stub.fetch('https://rate-limiter/ticket/consume', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket }),
  })
  if (!consumeRes.ok) {
    return jsonError('TICKET_STORE_UNAVAILABLE', 'Failed to consume exchange ticket.', requestId, 503)
  }

  const consumed = (await consumeRes.json()) as {
    valid?: boolean
    hashedToken?: string
    phone?: string
  }
  if (!consumed.valid || !consumed.hashedToken || consumed.phone !== phone) {
    return jsonError('TICKET_INVALID_OR_EXPIRED', 'Exchange ticket is invalid or expired.', requestId, 401)
  }

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = env
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return jsonError('AUTH_SERVICE_UNAVAILABLE', 'Authentication service is not configured.', requestId, 503)
  }

  const supabase = clientFactory(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  const { data: sessionData, error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: consumed.hashedToken,
    type: 'magiclink',
  })

  if (verifyError || !sessionData?.session?.access_token || !sessionData?.session?.refresh_token) {
    return jsonError('SESSION_EXCHANGE_FAILED', 'Failed to issue session.', requestId, 502)
  }

  return withNoStore(
    jsonSuccess(
      {
        ok: true,
        access_token: sessionData.session.access_token,
        refresh_token: sessionData.session.refresh_token,
      },
      requestId,
      200
    )
  )
}
