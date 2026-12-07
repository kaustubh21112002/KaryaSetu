export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'guest'

export function canManageWorkspace(role: WorkspaceRole | null): boolean {
  return role === 'owner' || role === 'admin'
}

export function canDeleteWorkspace(role: WorkspaceRole | null): boolean {
  return role === 'owner'
}

export function canWriteWorkspaceContent(role: WorkspaceRole | null): boolean {
  return role === 'owner' || role === 'admin' || role === 'member'
}

export function canInviteMembers(role: WorkspaceRole | null): boolean {
  return role === 'owner' || role === 'admin'
}

export function canChangeMemberRole(
  actorRole: WorkspaceRole | null,
  actorUserId: string,
  targetUserId: string,
  targetCurrentRole: WorkspaceRole,
  newRole: WorkspaceRole
): boolean {
  if (!canManageWorkspace(actorRole)) return false
  if (actorUserId === targetUserId) return false // Prevent self-escalation
  if (targetCurrentRole === 'owner') return false // Owner cannot be demoted
  if (newRole === 'owner') return false // Cannot assign owner via role change
  return true
}

export function canRemoveMember(
  actorRole: WorkspaceRole | null,
  actorUserId: string,
  targetUserId: string,
  targetCurrentRole: WorkspaceRole
): boolean {
  if (targetCurrentRole === 'owner') return false // Owner cannot be removed
  if (actorUserId === targetUserId) return true // Non-owner can leave
  return canManageWorkspace(actorRole)
}

export function assertWorkspaceMembership(
  activeWorkspaceId: string | null,
  memberWorkspaceIds: string[]
): boolean {
  if (!activeWorkspaceId) return false
  return memberWorkspaceIds.includes(activeWorkspaceId)
}
