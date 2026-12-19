import { useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Paperclip } from 'lucide-react'
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  uploadMessageAttachment,
  validateAttachmentFile,
} from '@/features/messaging/messagingService'

interface AttachmentButtonProps {
  client: SupabaseClient | null
  workspaceId: string
  messageId: string
  disabled?: boolean
  onUploaded?: () => void
}

export function AttachmentButton({
  client,
  workspaceId,
  messageId,
  disabled = false,
  onUploaded,
}: AttachmentButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)

    const validationError = validateAttachmentFile(file)
    if (validationError) {
      setError(validationError)
      return
    }
    if (!client) {
      setError('Available after sign in.')
      return
    }

    setUploading(true)
    const { error: uploadErr } = await uploadMessageAttachment(client, {
      workspaceId,
      messageId,
      file,
    })
    setUploading(false)

    if (uploadErr) {
      setError(uploadErr)
      return
    }
    onUploaded?.()
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_ATTACHMENT_MIME_TYPES.join(',')}
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || uploading}
        />
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
        >
          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
          {uploading ? 'Uploading...' : 'Attach'}
        </button>
        {disabled && (
          <span className="text-[11px] text-slate-400">Available after sign in.</span>
        )}
      </div>
      <p className="text-[11px] text-amber-700 dark:text-amber-400">
        Do not upload ID documents or bank details unless needed.
      </p>
      {error && (
        <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  )
}
