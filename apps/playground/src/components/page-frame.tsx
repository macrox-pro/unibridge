import { useEffect, useState, type ReactNode } from 'react'

import { cn } from 'cn'
import { BrandWordmark } from './brand-wordmark'
import { controlGap } from './ui/panel'

export function PageFrame(props: {
  scheme: string | null | undefined
  headerEnd?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  // Keep the pre-paint bootstrap (prefers-color-scheme) until the host scheme is known —
  // otherwise React would briefly strip `.dark` and flash white.
  const [bootDark] = useState(() => document.documentElement.classList.contains('dark'))
  const dark = props.scheme === 'dark' ? true : props.scheme === 'light' ? false : bootDark

  useEffect(() => {
    if (props.scheme !== 'dark' && props.scheme !== 'light') return
    const root = document.documentElement
    const nextDark = props.scheme === 'dark'
    root.classList.toggle('dark', nextDark)
    root.classList.toggle('light', !nextDark)
    root.style.colorScheme = nextDark ? 'dark' : 'light'
  }, [props.scheme])

  return (
    <div
      className={cn(
        dark && 'dark',
        'min-h-dvh bg-mist-50 text-mist-950 dark:bg-mist-950 dark:text-mist-50',
        'pt-(--ub-safe-top) pr-(--ub-safe-right) pb-(--ub-safe-bottom) pl-(--ub-safe-left)',
      )}
    >
      <div className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-6">
        <header className={cn('mb-5 flex flex-wrap items-center justify-between md:mb-6', controlGap)}>
          <div className={cn('flex min-w-0 items-center', controlGap, 'gap-3')}>
            <img
              // Public assets must respect Vite `base` (Pages: /unibridge/playground/).
              src={`${import.meta.env.BASE_URL}icon-128.png`}
              alt="UNIBRIDGE"
              width={56}
              height={56}
              className="h-12 w-12 shrink-0 rounded-xl border border-mist-200 shadow-xs md:h-14 md:w-14 dark:border-mist-800"
            />
            <div className="min-w-0">
              <h1 className="text-xl tracking-tight md:text-2xl">
                <BrandWordmark />
                <span className="brand-wordmark-suffix"> PLAYGROUND</span>
              </h1>
              <p className="mt-0.5 text-sm text-mist-600 dark:text-mist-400">
                Verification console for Telegram, VK, OK, MAX, and the browser.
              </p>
            </div>
          </div>
          {props.headerEnd}
        </header>
        {props.children}
      </div>
      {props.footer}
    </div>
  )
}
