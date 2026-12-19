import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Download, FileText } from 'lucide-react'
import {
  getAttachmentUrl,
  listConversationAttachments,
  type MessageAttachmentItem,
} from '@/features/messaging/messagingService'

interface ConversationAttachmentsProps {
  client: SupabaseClient | null
  workspaceId: string
  channelId?: string
  conversationId?: string
  disabled?: boolean
}

export function ConversationAttachments({
  client,
  workspaceId,
  channelId,
  conversationId,
  disabled = false,
}: ConversationAttachmentsProps) {
  const [attachments, setAttachments] = useState<MessageAttachmentItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  useEffect(() => {
    if (disabled || !client || !workspaceId || (!channelId && !conversationId)) {
      return
    }
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoading(true)
        setError(null)
      }
    })

    listConversationAttachments(client, { workspaceId, channelId, conversationId }).then(
      ({ data, error: fetchErr }) => {
        if (cancelled) return
        if (fetchErr) {
          setAttachments([])
          setError(fetchErr)
        } else {
          setAttachments(data)
        }
        setLoading(false)
      }
    )

    return () => {
      cancelled = true
    }
  }, [client, workspaceId, channelId, conversationId, disabled])

  const handleDownload = async (attachmentId: string) => {
    if (!client) return
    setDownloadingId(attachmentId)
    setError(null)
    const { url, error: urlErr } = await getAttachmentUrl(client, attachmentId)
    setDownloadingId(null)
    if (urlErr || !url) {
      setError(urlErr ?? 'Failed to generate download link.')
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  if (disabled) {
    return (
      <div className="border-b border-slate-200/80 px-5 py-2 text-xs text-slate-500 dark:border-white/10">
        Files: Available after sign in.
      </div>
    )
  }

  return (
    <div className="border-b border-slate-200/80 px-5 py-2 text-xs dark:border-white/10">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-600 dark:text-slate-300">Files:</span>
        {loading ? (
          <span className="text-slate-400">Loading files...</span>
        ) : error ? (
          <span className="text-red-600 dark:text-red-400">{error}</span>
        ) : attachments.length === 0 ? (
          <span className="text-slate-400">No files shared here yet.</span>
        ) : (
          attachments.map((att) => (
            <button
              key={att.id}
              type="button"
              disabled={downloadingId === att.id}
              onClick={() => handleDownload(att.id)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileText className="h-3 w-3" aria-hidden="true" />
              <span className="max-w-[140px] truncate">{att.fileName}</span>
              <Download className="h-3 w-3" aria-hidden="true" />
              {downloadingId === att.id && <span>Loading...</span>}
            </button>
          ))
        )}
      </div>
    </div>
  )
}
