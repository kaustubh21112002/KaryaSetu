import { describe, expect, it } from 'vitest'
import {
  assertWorkspaceMembership,
  canChangeMemberRole,
  canDeleteWorkspace,
  canInviteMembers,
  canRemoveMember,
  canWriteWorkspaceContent,
} from './workspacePermissions'

describe('workspacePermissions', () => {
  it('blocks unauthorized workspace access', () => {
    expect(assertWorkspaceMembership('ws-secret', ['ws-1', 'ws-2'])).toBe(false)
    expect(assertWorkspaceMembership(null, ['ws-1'])).toBe(false)
    expect(assertWorkspaceMembership('ws-1', ['ws-1', 'ws-2'])).toBe(true)
  })

  it('prevents members and guests from inviting or deleting workspaces', () => {
    expect(canInviteMembers('member')).toBe(false)
    expect(canInviteMembers('guest')).toBe(false)
    expect(canDeleteWorkspace('admin')).toBe(false)
    expect(canDeleteWorkspace('owner')).toBe(true)
  })

  it('prevents self-escalation and owner demotion/removal', () => {
    expect(canChangeMemberRole('admin', 'u1', 'u1', 'admin', 'owner')).toBe(false)
    expect(canChangeMemberRole('admin', 'u1', 'u2', 'owner', 'member')).toBe(false)
    expect(canChangeMemberRole('owner', 'u1', 'u2', 'member', 'admin')).toBe(true)

    expect(canRemoveMember('admin', 'u1', 'u2', 'owner')).toBe(false)
    expect(canRemoveMember('member', 'u1', 'u2', 'guest')).toBe(false)
    expect(canRemoveMember('admin', 'u1', 'u2', 'member')).toBe(true)
  })

  it('blocks guest role from writing projects, tasks, or pages while allowing members/admins/owners', () => {
    expect(canWriteWorkspaceContent('guest')).toBe(false)
    expect(canWriteWorkspaceContent(null)).toBe(false)
    expect(canWriteWorkspaceContent('member')).toBe(true)
    expect(canWriteWorkspaceContent('admin')).toBe(true)
    expect(canWriteWorkspaceContent('owner')).toBe(true)
  })
})
