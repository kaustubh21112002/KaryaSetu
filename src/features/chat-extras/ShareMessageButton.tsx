import { useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Share2 } from 'lucide-react'
import { shareMessage } from '@/features/messaging/messagingService'

interface ShareTarget {
  type: 'channel' | 'dm'
  id: string
  label: string
}

interface ShareMessageButtonProps {
  client: SupabaseClient | null
  sourceMessageId: string
  senderId: string
  workspaceId: string
  targets: ShareTarget[]
  disabled?: boolean
  onShared?: () => void
}

export function ShareMessageButton({
  client,
  sourceMessageId,
  senderId,
  workspaceId,
  targets,
  disabled = false,
  onShared,
}: ShareMessageButtonProps) {
  const [open, setOpen] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleShare = async (target: ShareTarget) => {
    if (!client) {
      setError('Available after sign in.')
      return
    }
    setSharing(true)
    setError(null)
    const { error: shareErr } = await shareMessage(client, {
      sourceMessageId,
      senderId,
      targetWorkspaceId: workspaceId,
      targetChannelId: target.type === 'channel' ? target.id : undefined,
      targetConversationId: target.type === 'dm' ? target.id : undefined,
    })
    setSharing(false)
    if (shareErr) {
      setError(shareErr)
      return
    }
    setOpen(false)
    onShared?.()
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Share2 className="h-3 w-3" aria-hidden="true" />
        Share
      </button>
      {disabled && (
        <span className="ml-1 text-[11px] text-slate-400">Available after sign in.</span>
      )}
      {open && !disabled && (
        <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-slate-900">
          {targets.length === 0 ? (
            <p className="px-2 py-1 text-xs text-slate-500">No other conversations.</p>
          ) : (
            targets.map((t) => (
              <button
                key={`${t.type}:${t.id}`}
                type="button"
                disabled={sharing}
                onClick={() => handleShare(t)}
                className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="truncate">
                  {t.type === 'channel' ? `#${t.label}` : t.label}
                </span>
              </button>
            ))
          )}
          {error && (
            <p className="mt-1 px-2 text-[11px] text-red-600 dark:text-red-400">{error}</p>
          )}
        </div>
      )}
    </div>
  )
}
