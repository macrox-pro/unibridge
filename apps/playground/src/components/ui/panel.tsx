import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

export function Panel(props: {
  title?: string
  children: ReactNode
  className?: string
  /** `card` = bordered panel; `strip` = full-bleed console section without card chrome. */
  variant?: 'card' | 'strip'
}) {
  const variant = props.variant ?? 'card'
  return (
    <section
      className={cn(
        variant === 'card' &&
          'rounded-xl border border-mist-200 bg-white p-4 shadow-sm dark:border-mist-800 dark:bg-mist-900',
        variant === 'strip' &&
          'border-t border-mist-200 bg-transparent pt-5 dark:border-mist-800 md:border md:border-mist-200 md:bg-white md:p-5 md:pt-5 md:shadow-none dark:md:border-mist-800 dark:md:bg-mist-900',
        props.className,
      )}
    >
      {props.title ? (
        <h2
          className={cn(
            'mb-3 font-semibold tracking-wide text-mist-700 uppercase dark:text-mist-300',
            variant === 'strip' ? 'text-base normal-case tracking-tight text-mist-900 dark:text-mist-50' : 'text-sm',
          )}
        >
          {props.title}
        </h2>
      ) : null}
      {props.children}
    </section>
  )
}
