import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

export function Panel(props: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        'rounded-xl border border-mist-200 bg-white p-4 shadow-sm dark:border-mist-800 dark:bg-mist-900',
        props.className,
      )}
    >
      {props.title ? (
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-mist-700 uppercase dark:text-mist-300">
          {props.title}
        </h2>
      ) : null}
      {props.children}
    </section>
  )
}
