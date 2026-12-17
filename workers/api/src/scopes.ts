export const ALLOWED_V1_SCOPES = [
  'workspaces:read',
  'projects:read',
  'projects:write',
  'tasks:read',
  'tasks:write',
] as const

export type V1ApiScope = (typeof ALLOWED_V1_SCOPES)[number]

export function hasScope(grantedScopes: string[], required: V1ApiScope): boolean {
  return grantedScopes.includes(required)
}
