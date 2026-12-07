import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, CheckSquare, ChevronDown, ChevronUp, MessageSquare, ShieldCheck } from 'lucide-react'

export interface DynamicIslandProps {
  workspaceName: string
  slaLabel?: string
  unreadAlerts?: number
}

export function DynamicIsland({
  workspaceName,
  slaLabel = 'SLA Active · IN',
  unreadAlerts = 0,
}: DynamicIslandProps) {
  const [expanded, setExpanded] = useState(false)
  const navigate = useNavigate()

  return (
    <div className="relative z-30 flex justify-center">
      <div className="rounded-2xl border border-slate-200 bg-slate-900 text-white shadow-sm transition-all duration-200">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex items-center gap-2.5 px-3.5 py-1.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-2xl"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
          <span className="max-w-[140px] truncate">{workspaceName}</span>
          <span className="text-slate-400">·</span>
          <span className="text-teal-300">{slaLabel}</span>
          {unreadAlerts > 0 && (
            <span className="rounded-full bg-teal-500 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950">
              {unreadAlerts}
            </span>
          )}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          )}
        </button>

        {expanded && (
          <div className="border-t border-slate-800 px-3.5 py-2.5 text-xs">
            <p className="mb-2 text-[11px] text-slate-400">
              DPDP Data Residency: India (IN) · Workspace-isolated
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setExpanded(false)
                  navigate('/app/chat')
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
              >
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                Chat
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpanded(false)
                  navigate('/app/tasks')
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
              >
                <CheckSquare className="h-3 w-3" aria-hidden="true" />
                Tasks
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpanded(false)
                  navigate('/app/knowledge')
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
              >
                <BookOpen className="h-3 w-3" aria-hidden="true" />
                Docs
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
