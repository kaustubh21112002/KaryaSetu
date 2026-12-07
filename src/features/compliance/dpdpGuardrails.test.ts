import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createDpdpAuditEvent,
  createDpdpConsentNotice,
  persistDpdpAuditEvent,
  persistDpdpConsentNotice,
  redactPii,
} from './dpdpGuardrails'

describe('dpdpGuardrails', () => {
  it('redacts emails and Indian mobile numbers from text', () => {
    const input = 'Contact aarav@example.com or +91 9876543210 for details.'
    expect(redactPii(input)).toBe('Contact [REDACTED_EMAIL] or [REDACTED_PHONE] for details.')
  })

  it('rejects invalid UUIDs when creating an audit event', () => {
    const res = createDpdpAuditEvent({
      workspaceId: 'bad-id',
      actorId: '11111111-1111-4111-8111-111111111111',
      action: 'page.view',
      resourceType: 'page',
    })
    expect(res.data).toBeNull()
    expect(res.error).toContain('UUID')
  })

  it('creates an India-resident DPDP consent notice', () => {
    const notice = createDpdpConsentNotice('rag_indexing')
    expect(notice.dataResidency).toBe('IN')
    expect(notice.purpose).toBe('rag_indexing')
  })

  it('persists DPDP consent notice to dpdp_consent_records with valid UUIDs', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null })
    const client = { from: vi.fn().mockReturnValue({ insert }) } as unknown as SupabaseClient

    const res = await persistDpdpConsentNotice(client, {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      userId: '22222222-2222-4222-8222-222222222222',
      purpose: 'workspace_operations',
    })

    expect(res.error).toBeNull()
    expect(client.from).toHaveBeenCalledWith('dpdp_consent_records')
    expect(insert).toHaveBeenCalledTimes(1)
  })

  it('persists DPDP audit event to dpdp_audit_logs with valid UUIDs', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null })
    const client = { from: vi.fn().mockReturnValue({ insert }) } as unknown as SupabaseClient

    const res = await persistDpdpAuditEvent(client, {
      workspaceId: '11111111-1111-4111-8111-111111111111',
      actorId: '22222222-2222-4222-8222-222222222222',
      action: 'rag.query',
      resourceType: 'rag_query',
    })

    expect(res.error).toBeNull()
    expect(client.from).toHaveBeenCalledWith('dpdp_audit_logs')
    expect(insert).toHaveBeenCalledTimes(1)
  })
})
