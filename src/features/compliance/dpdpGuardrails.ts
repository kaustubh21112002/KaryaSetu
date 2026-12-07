import type { SupabaseClient } from '@supabase/supabase-js'
import { isValidUuid } from '@/features/projects/projectTaskService'

export interface DpdpConsentNotice {
  noticeVersion: string
  purpose: 'workspace_operations' | 'rag_indexing' | 'audit_logging'
  dataResidency: 'IN'
  consentedAt: string
}

export interface DpdpAuditEvent {
  workspaceId: string
  actorId: string
  action: string
  resourceType: 'page' | 'task' | 'project' | 'message' | 'rag_query' | 'erasure_request'
  resourceId?: string
  occurredAt: string
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
const PHONE_PATTERN = /(?:\+91[-\s]?)?\b[6-9]\d{9}\b/g

/**
 * Redacts common PII (emails, Indian mobile numbers) before writing to client logs or telemetry.
 */
export function redactPii(text: string): string {
  return text
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(PHONE_PATTERN, '[REDACTED_PHONE]')
}

/**
 * Validates workspace isolation and builds a DPDP-compliant audit event payload.
 */
export function createDpdpAuditEvent(input: {
  workspaceId: string
  actorId: string
  action: string
  resourceType: DpdpAuditEvent['resourceType']
  resourceId?: string
}): { data: DpdpAuditEvent | null; error: string | null } {
  if (!isValidUuid(input.workspaceId) || !isValidUuid(input.actorId)) {
    return { data: null, error: 'Valid workspaceId and actorId UUIDs are required.' }
  }
  if (!input.action.trim()) {
    return { data: null, error: 'Audit action is required.' }
  }

  return {
    data: {
      workspaceId: input.workspaceId,
      actorId: input.actorId,
      action: input.action.trim(),
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      occurredAt: new Date().toISOString(),
    },
    error: null,
  }
}

export function createDpdpConsentNotice(
  purpose: DpdpConsentNotice['purpose'],
  noticeVersion = '2025.1'
): DpdpConsentNotice {
  return {
    noticeVersion,
    purpose,
    dataResidency: 'IN',
    consentedAt: new Date().toISOString(),
  }
}

export async function persistDpdpConsentNotice(
  client: SupabaseClient,
  input: {
    workspaceId: string
    userId: string
    purpose: DpdpConsentNotice['purpose']
    status?: 'granted' | 'withdrawn' | 'erasure_requested'
    noticeVersion?: string
  }
): Promise<{ error: string | null }> {
  if (!isValidUuid(input.workspaceId) || !isValidUuid(input.userId)) {
    return { error: 'Valid workspaceId and userId UUIDs are required.' }
  }

  const notice = createDpdpConsentNotice(input.purpose, input.noticeVersion)
  const { error } = await client.from('dpdp_consent_records').insert({
    workspace_id: input.workspaceId,
    user_id: input.userId,
    purpose: notice.purpose,
    notice_version: notice.noticeVersion,
    data_residency: notice.dataResidency,
    status: input.status ?? 'granted',
    consented_at: notice.consentedAt,
  })

  return { error: error ? error.message : null }
}

export async function persistDpdpAuditEvent(
  client: SupabaseClient,
  input: {
    workspaceId: string
    actorId: string
    action: string
    resourceType: DpdpAuditEvent['resourceType']
    resourceId?: string
  }
): Promise<{ error: string | null }> {
  const built = createDpdpAuditEvent(input)
  if (built.error || !built.data) {
    return { error: built.error ?? 'Invalid audit event.' }
  }

  const { error } = await client.from('dpdp_audit_logs').insert({
    workspace_id: built.data.workspaceId,
    actor_id: built.data.actorId,
    action: built.data.action,
    resource_type: built.data.resourceType,
    resource_id: built.data.resourceId ?? null,
    occurred_at: built.data.occurredAt,
  })

  return { error: error ? error.message : null }
}
