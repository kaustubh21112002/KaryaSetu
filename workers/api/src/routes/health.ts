import { jsonSuccess } from '../response'

export function handleHealth(requestId: string): Response {
  return jsonSuccess(
    {
      status: 'ok',
      service: 'karyasetu-api',
      version: 'v1',
    },
    requestId,
    200
  )
}
