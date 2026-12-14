import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

type BadgeTone = 'neutral' | 'sky' | 'emerald' | 'amber' | 'rose'

const TONE: Record<BadgeTone, string> = {
  neutral: 'bg-mist-100 text-mist-800 dark:bg-mist-800 dark:text-mist-100',
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  amber: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
}

export function Badge(props: { children: ReactNode; tone?: BadgeTone; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums',
        TONE[props.tone ?? 'neutral'],
        props.className,
      )}
    >
      {props.children}
    </span>
  )
}
