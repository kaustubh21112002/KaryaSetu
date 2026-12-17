interface StarterKitEmptyStateProps {
  onApply: () => void
  applying: boolean
  error: string | null
}

export function StarterKitEmptyState({ onApply, applying, error }: StarterKitEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onApply}
        disabled={applying}
        className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {applying ? (
          <>
            <span role="status" className="inline-flex items-center">
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none"
              />
            </span>
            <span>Loading starter kit...</span>
          </>
        ) : (
          'Load Indian SME Starter Kit'
        )}
      </button>
      <p className="text-center text-xs text-slate-500 dark:text-slate-400">
        Creates #sales-leads, #gst-compliance, Q4 Sprint Board, and Employee SOP Wiki.
      </p>
      {error && (
        <p className="text-center text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  )
}
