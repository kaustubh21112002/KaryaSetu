export interface ApiMeta {
  request_id: string
  version: 'v1'
}

export function jsonSuccess<T>(data: T, requestId: string, status = 200, headers?: HeadersInit): Response {
  const body = {
    success: true,
    data,
    meta: { request_id: requestId, version: 'v1' } satisfies ApiMeta,
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Request-Id': requestId,
      ...headers,
    },
  })
}

export function jsonError(
  code: string,
  message: string,
  requestId: string,
  status: number,
  headers?: HeadersInit
): Response {
  const body = {
    success: false,
    error: { code, message },
    meta: { request_id: requestId, version: 'v1' } satisfies ApiMeta,
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Request-Id': requestId,
      ...headers,
    },
  })
}
