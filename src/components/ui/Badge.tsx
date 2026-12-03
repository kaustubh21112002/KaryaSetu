import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-teal-50 text-teal-700 border border-teal-200/70',
        blue: 'bg-blue-50 text-blue-700 border border-blue-200/70',
        navy: 'bg-slate-900 text-white',
        secondary: 'bg-slate-100 text-slate-700',
        warning: 'bg-amber-50 text-amber-700 border border-amber-200/70',
        danger: 'bg-red-50 text-red-700 border border-red-200/70',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
