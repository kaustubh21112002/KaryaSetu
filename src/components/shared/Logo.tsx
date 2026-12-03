import { Layers } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LogoProps {
  className?: string
  showText?: boolean
}

export function Logo({ className, showText = true }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-blue-600 text-white shadow-sm">
        <Layers className="h-4 w-4" />
      </div>
      {showText && (
        <span className="text-lg font-bold tracking-tight text-slate-900">
          Karya<span className="text-teal-600">Setu</span>
        </span>
      )}
    </div>
  )
}
