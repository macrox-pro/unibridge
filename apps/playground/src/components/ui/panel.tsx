import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

export function Panel(props: {
  title?: string
  meta?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        'rounded-xl border border-mist-200 bg-white p-4 shadow-sm dark:border-mist-800 dark:bg-mist-900',
        props.className,
      )}
    >
      {props.title || props.meta || props.actions ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {props.title ? (
              <h2 className="text-sm font-semibold tracking-wide text-mist-700 uppercase dark:text-mist-300">
                {props.title}
              </h2>
            ) : null}
            {props.meta}
          </div>
          {props.actions ? <div className="flex flex-wrap items-center gap-2">{props.actions}</div> : null}
        </div>
      ) : null}
      {props.children}
    </section>
  )
}
