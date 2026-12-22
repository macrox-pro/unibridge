import { useEffect, useState, type ReactNode } from 'react'

import { cn } from 'cn'
import { docsHref, getPreviewSession } from '../lib/host-preview'
import { BrandWordmark } from './brand-wordmark'
import { HostSwitcher } from './host-switcher'
import { controlGap } from './ui/panel'

const DOC_LINKS = [
  { path: '', label: 'Docs' },
  { path: 'platforms/mapping', label: 'Capability matrix' },
  { path: 'platforms/manual-verification', label: 'Manual verification' },
] as const
const GITHUB_URL = 'https://github.com/macrox-pro/unibridge'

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
  const preview = getPreviewSession()
  const docsBase = import.meta.env.BASE_URL
  const linkClass = 'text-sky-700 underline-offset-2 hover:underline dark:text-sky-300'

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
              {preview.allowed ? (
                <div className="mt-3">
                  <HostSwitcher mock={preview.mock} />
                </div>
              ) : null}
              {preview.warning ? (
                <p
                  data-testid="mock-warning"
                  role="status"
                  className="mt-2 max-w-xl rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
                >
                  {preview.warning}
                </p>
              ) : null}
            </div>
          </div>
          {props.headerEnd}
        </header>
        {props.children}
        <nav
          data-testid="playground-docs-links"
          aria-label="Documentation"
          className={cn('mt-6 flex flex-wrap text-sm', controlGap)}
        >
          {DOC_LINKS.map((item) => (
            <a key={item.label} className={linkClass} href={docsHref(docsBase, item.path)}>
              {item.label}
            </a>
          ))}
          <a className={linkClass} href={GITHUB_URL}>
            GitHub
          </a>
        </nav>
      </div>
      {props.footer}
    </div>
  )
}
