import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

export function CodeBlock(props: {
  children: ReactNode
  testId?: string
  className?: string
  tone?: 'light' | 'dark'
}) {
  const tone = props.tone ?? 'light'
  return (
    <pre
      data-testid={props.testId}
      className={cn(
        'max-h-72 overflow-auto rounded-lg border p-3 font-mono text-xs leading-relaxed tab-2',
        'scrollbar-thin scrollbar-gutter-stable',
        tone === 'dark'
          ? 'border-mist-800 bg-mist-950 text-mist-100 scrollbar-thumb-mist-700 scrollbar-track-mist-900'
          : 'border-mist-200 bg-mist-50 text-mist-900 scrollbar-thumb-mist-300 scrollbar-track-mist-100 dark:border-mist-800 dark:bg-mist-950 dark:text-mist-100 dark:scrollbar-thumb-mist-700 dark:scrollbar-track-mist-900',
        props.className,
      )}
    >
      {props.children}
    </pre>
  )
}
