import { resolveThemeCssNames, type ThemeColors } from '@unibridge/core'
import { useBridgeState, useThemeColors } from '@unibridge/react'
import { useMemo } from 'react'

import { cn } from 'cn'
import { Panel, controlGap } from './ui/panel'

const SLOT_ORDER = [
  'background',
  'secondaryBackground',
  'text',
  'hint',
  'link',
  'button',
  'buttonText',
  'headerBackground',
  'accentText',
  'sectionBackground',
  'sectionHeaderText',
  'subtitle',
  'destructive',
  'separator',
  'bottomBar',
] as const satisfies ReadonlyArray<keyof ThemeColors>

export function ThemeColorsPanel() {
  const colors = useThemeColors()
  const { platform } = useBridgeState()
  const names = useMemo(() => resolveThemeCssNames(platform, true), [platform])

  const entries = useMemo(() => {
    if (!colors) return []
    return SLOT_ORDER.flatMap((slot) => {
      const value = colors[slot]
      return value === undefined ? [] : [{ slot, value, cssVar: names[slot] }]
    })
  }, [colors, names])

  if (entries.length === 0) return null

  return (
    <Panel title="Theme colors">
      <p className="text-xs text-mist-500 dark:text-mist-400">
        Host palette from <span className="font-mono">theme.colors()</span>, exposed as{' '}
        <span className="font-mono">--ub-theme-*</span> CSS variables.
      </p>
      <ul
        data-testid="theme-colors"
        className={cn('grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]', controlGap)}
      >
        {entries.map((entry) => (
          <li
            key={entry.slot}
            data-testid="theme-tile"
            className="flex min-w-0 items-start gap-3 rounded-lg border border-mist-200/80 bg-mist-50/70 px-3 py-2 dark:border-mist-800/80 dark:bg-mist-950/50"
          >
            <span
              aria-hidden
              className="h-8 w-8 shrink-0 rounded-md border border-mist-300 shadow-xs dark:border-mist-700"
              style={{ background: entry.value }}
            />
            <div className="min-w-0 flex-1">
              <p
                data-testid="theme-name"
                className="wrap-break-word font-mono text-xs font-semibold text-mist-900 dark:text-mist-100"
              >
                {entry.slot}
              </p>
              <p
                data-testid="theme-value"
                className="wrap-break-word font-mono text-[11px] text-mist-500 dark:text-mist-400"
              >
                {entry.value}
              </p>
              <p
                data-testid="theme-var"
                className="wrap-break-word font-mono text-[11px] text-sky-700 dark:text-sky-300"
              >
                {entry.cssVar}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
