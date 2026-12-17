import { Layers } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LogoProps {
  className?: string
  showText?: boolean
  variant?: 'light' | 'dark'
}

export function Logo({ className, showText = true, variant = 'light' }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-blue-600 text-white shadow-sm">
        <Layers className="h-4 w-4" />
      </div>
      {showText && (
        <span
          className={cn(
            'text-lg font-bold tracking-tight',
            variant === 'dark' ? 'text-[#F5F7FB]' : 'text-slate-900 dark:text-white'
          )}
        >
          Karya<span className={variant === 'dark' ? 'text-[#14B8A6]' : 'text-teal-600'}>Setu</span>
        </span>
      )}
    </div>
  )
}
