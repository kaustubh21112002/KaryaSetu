import { useState, type FormEvent } from 'react'
import { AlertCircle, Trash2, UserPlus } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useAuth } from '@/features/auth/AuthContext'
import { useWorkspace } from '@/features/workspaces/WorkspaceContext'
import {
  canChangeMemberRole,
  canInviteMembers,
  canManageWorkspace,
  canRemoveMember,
  type WorkspaceRole,
} from '@/features/workspaces/workspacePermissions'

export function SettingsPage() {
  const { user, profile, updateProfileName } = useAuth()
  const {
    activeWorkspace,
    members,
    invitations,
    createWorkspace,
    updateWorkspaceName,
    inviteMember,
    updateMemberRole,
    removeMember,
  } = useWorkspace()

  const [displayName, setDisplayName] = useState(profile?.full_name ?? '')
  const [wsName, setWsName] = useState(activeWorkspace?.name ?? '')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, 'owner'>>('member')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const currentRole = activeWorkspace?.role ?? null
  const isManager = canManageWorkspace(currentRole)

  const handleSaveDisplayName = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setFeedback(null)
    const { error: err } = await updateProfileName(displayName)
    if (err) setError(err)
    else setFeedback('Display name updated.')
  }

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setFeedback(null)
    const { error: err } = await updateWorkspaceName(wsName)
    if (err) setError(err)
    else setFeedback('Workspace name updated.')
  }

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setFeedback(null)
    const { error: err } = await inviteMember(inviteEmail, inviteRole)
    if (err) setError(err)
    else {
      setFeedback(`Invitation sent to ${inviteEmail}.`)
      setInviteEmail('')
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Workspace Settings</h1>
        <p className="text-sm text-slate-500">
          Manage {activeWorkspace?.name ?? 'workspace'} details, members, and roles
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-800">
          {feedback}
        </div>
      )}

      {/* Profile Details */}
      <Card>
        <CardHeader>
          <CardTitle>Your Profile</CardTitle>
          <CardDescription>Update how your name appears across the workspace</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveDisplayName} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="settings-display-name" className="text-sm font-medium text-slate-700">
                Display Name
              </label>
              <Input
                id="settings-display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your full name"
              />
            </div>
            <Button type="submit" size="sm">
              Save Display Name
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Workspace Details */}
      {activeWorkspace ? (
        <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>General Information</CardTitle>
              <CardDescription>Your role: {currentRole ?? 'member'}</CardDescription>
            </div>
            <Badge variant="default" className="capitalize">
              {currentRole ?? 'member'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveName} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="settings-ws" className="text-sm font-medium text-slate-700">
                Workspace Name
              </label>
              <Input
                id="settings-ws"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                disabled={!isManager}
              />
            </div>
            <Button type="submit" size="sm" disabled={!isManager}>
              Save Workspace Name
            </Button>
          </form>
        </CardContent>
      </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Create Workspace</CardTitle>
            <CardDescription>You do not have an active workspace yet.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                setError(null)
                setFeedback(null)
                const { error: err } = await createWorkspace(wsName)
                if (err) setError(err)
                else setFeedback('Workspace created.')
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label htmlFor="settings-create-ws" className="text-sm font-medium text-slate-700">
                  Workspace Name
                </label>
                <Input
                  id="settings-create-ws"
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  placeholder="Enter workspace name"
                />
              </div>
              <Button type="submit" size="sm">
                Create workspace
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Invite Member */}
      {canInviteMembers(currentRole) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-teal-600" />
              Invite Team Member
            </CardTitle>
            <CardDescription>Send an invitation with a specific workspace role</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@company.in"
                className="flex-1"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as Exclude<WorkspaceRole, 'owner'>)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
                aria-label="Select role"
              >
                <option value="admin">Admin</option>
                <option value="member">Member</option>
                <option value="guest">Guest</option>
              </select>
              <Button type="submit" size="sm">
                Send Invite
              </Button>
            </form>

            {invitations.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-slate-500 uppercase">Pending Invitations</p>
                {invitations.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between text-xs text-slate-700">
                    <span>{inv.email}</span>
                    <Badge variant="secondary" className="capitalize">
                      {inv.role}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Members List */}
      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
          <CardDescription>People with access to this workspace</CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {members.map((member) => {
            const allowRoleChange = canChangeMemberRole(
              currentRole,
              user?.id ?? '',
              member.userId,
              member.role,
              'member'
            )
            const allowRemove = canRemoveMember(
              currentRole,
              user?.id ?? '',
              member.userId,
              member.role
            )

            return (
              <div
                key={member.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{member.fullName}</p>
                  <p className="text-xs text-slate-500">{member.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {allowRoleChange ? (
                    <select
                      value={member.role}
                      onChange={(e) =>
                        updateMemberRole(member.id, e.target.value as Exclude<WorkspaceRole, 'owner'>)
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800"
                      aria-label={`Role for ${member.fullName}`}
                    >
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                      <option value="guest">Guest</option>
                    </select>
                  ) : (
                    <Badge variant="secondary" className="capitalize">
                      {member.role}
                    </Badge>
                  )}
                  {allowRemove && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeMember(member.id)}
                      aria-label={`Remove ${member.fullName}`}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
