import { jsonError } from './response'

const MAX_BODY_BYTES = 64 * 1024 // 64 KB

export async function parseValidatedJson(
  request: Request,
  allowedFields: readonly string[],
  requestId: string
): Promise<{ data: Record<string, unknown> | null; errorResponse: Response | null }> {
  const contentType = request.headers.get('Content-Type') ?? ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return {
      data: null,
      errorResponse: jsonError(
        'UNSUPPORTED_MEDIA_TYPE',
        'Content-Type must be application/json.',
        requestId,
        415
      ),
    }
  }

  const raw = await request.text()
  const byteLength = new TextEncoder().encode(raw).length
  if (byteLength > MAX_BODY_BYTES) {
    return {
      data: null,
      errorResponse: jsonError(
        'PAYLOAD_TOO_LARGE',
        'Request body exceeds 64 KB limit.',
        requestId,
        413
      ),
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {
      data: null,
      errorResponse: jsonError('INVALID_JSON', 'Request body must be valid JSON.', requestId, 400),
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      data: null,
      errorResponse: jsonError('VALIDATION_ERROR', 'Request body must be a JSON object.', requestId, 400),
    }
  }

  const record = parsed as Record<string, unknown>
  const unexpected = Object.keys(record).filter((k) => !allowedFields.includes(k))
  if (unexpected.length > 0) {
    return {
      data: null,
      errorResponse: jsonError(
        'UNEXPECTED_FIELDS',
        `Unexpected fields: ${unexpected.join(', ')}`,
        requestId,
        400
      ),
    }
  }

  return { data: record, errorResponse: null }
}
