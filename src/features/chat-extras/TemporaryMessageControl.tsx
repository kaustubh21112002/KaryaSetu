import { Clock } from 'lucide-react'
import { ALLOWED_EXPIRY_HOURS, type ExpiryHours } from '@/features/messaging/messagingService'

interface TemporaryMessageControlProps {
  value: ExpiryHours | null
  onChange: (hours: ExpiryHours | null) => void
  disabled?: boolean
  expiresAt?: string | null
}

const LABELS: Record<ExpiryHours, string> = {
  1: '1 hour',
  24: '24 hours',
  168: '7 days',
}

function formatRemaining(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now()
  if (Number.isNaN(diffMs) || diffMs <= 0) return 'Expired'
  const mins = Math.floor(diffMs / 60000)
  if (mins < 60) return `Expires in ${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Expires in ${hours}h`
  const days = Math.floor(hours / 24)
  return `Expires in ${days}d`
}

export function TemporaryMessageControl({
  value,
  onChange,
  disabled = false,
  expiresAt = null,
}: TemporaryMessageControlProps) {
  if (expiresAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
        <Clock className="h-3 w-3" aria-hidden="true" />
        {formatRemaining(expiresAt)}
      </span>
    )
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      <select
        aria-label="Temporary message expiry"
        disabled={disabled}
        value={value ?? ''}
        onChange={(e) => {
          const raw = e.target.value
          onChange(raw ? (Number(raw) as ExpiryHours) : null)
        }}
        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
      >
        <option value="">Keep</option>
        {ALLOWED_EXPIRY_HOURS.map((h) => (
          <option key={h} value={h}>
            {LABELS[h]}
          </option>
        ))}
      </select>
      {disabled && (
        <span className="text-[11px] text-slate-400">Available after sign in.</span>
      )}
    </div>
  )
}
