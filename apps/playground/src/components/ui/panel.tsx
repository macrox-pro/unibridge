import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

/** Shared surface padding / gap scale used across playground panels. */
export const panelPad = 'p-4 md:p-5'
export const panelGap = 'gap-3'
export const controlGap = 'gap-2'
export const stackGap = 'gap-4 md:gap-5'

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
        'flex flex-col rounded-xl border border-mist-200 bg-white shadow-sm dark:border-mist-800 dark:bg-mist-900',
        panelPad,
        panelGap,
        props.className,
      )}
    >
      {props.title || props.meta || props.actions ? (
        <div className={cn('flex flex-wrap items-center justify-between', controlGap)}>
          <div className={cn('flex min-w-0 flex-wrap items-center', controlGap)}>
            {props.title ? (
              <h2 className="text-sm font-semibold tracking-wide text-mist-700 uppercase dark:text-mist-300">
                {props.title}
              </h2>
            ) : null}
            {props.meta}
          </div>
          {props.actions ? <div className={cn('flex flex-wrap items-center', controlGap)}>{props.actions}</div> : null}
        </div>
      ) : null}
      {props.children}
    </section>
  )
}
