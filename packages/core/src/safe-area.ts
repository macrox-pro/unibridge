import type { Bridge } from './bridge'
import type { Insets, SafeArea, SafeAreaLayers, Unsubscribe } from './types'

export const ZERO_INSETS: Insets = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 })

const EDGES = ['top', 'right', 'bottom', 'left'] as const
type Edge = (typeof EDGES)[number]

export interface ResolveSafeAreaInput {
  host?: SafeAreaLayers
  override?: Partial<Insets>
  css?: Insets
}

/**
 * Layered safe-area resolution.
 * Precedence per edge: developer override → host layers → CSS env → none.
 * An override changes only `total` on that edge; `device` and `content` keep the
 * underlying host or CSS facts.
 */
export function resolveSafeArea(input: ResolveSafeAreaInput = {}): SafeArea {
  const { host, override, css } = input
  const device: Insets = { ...ZERO_INSETS }
  const content: Insets = { ...ZERO_INSETS }
  const total: Insets = { ...ZERO_INSETS }

  for (const edge of EDGES) {
    if (host) {
      device[edge] = host.device[edge]
      content[edge] = host.content[edge]
      total[edge] = host.device[edge] + host.content[edge]
    } else if (css) {
      device[edge] = css[edge]
      content[edge] = 0
      total[edge] = css[edge]
    }

    if (override && override[edge] !== undefined) {
      total[edge] = override[edge]!
    }
  }

  const source: SafeArea['source'] =
    override && EDGES.some((edge) => override[edge] !== undefined)
      ? 'override'
      : host
        ? 'host'
        : css
          ? 'css-env'
          : 'none'

  return { source, device, content, total }
}

function parseCssPx(value: string): number {
  const n = Number.parseFloat(value)
  return Number.isFinite(n) ? n : 0
}

/** Reads CSS `env(safe-area-inset-*)` pixel values, or `undefined` outside a browser. */
export function readCssSafeArea(win?: Window | null): Insets | undefined {
  if (!win?.document?.documentElement) return undefined
  const el = win.document.createElement('div')
  el.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  win.document.documentElement.appendChild(el)
  const style = win.getComputedStyle(el)
  const insets: Insets = {
    top: parseCssPx(style.paddingTop),
    right: parseCssPx(style.paddingRight),
    bottom: parseCssPx(style.paddingBottom),
    left: parseCssPx(style.paddingLeft),
  }
  el.remove()
  return insets
}

const CSS_VARS = [
  '--ub-safe-top',
  '--ub-safe-right',
  '--ub-safe-bottom',
  '--ub-safe-left',
  '--ub-safe-device-top',
  '--ub-safe-device-right',
  '--ub-safe-device-bottom',
  '--ub-safe-device-left',
  '--ub-safe-content-top',
  '--ub-safe-content-right',
  '--ub-safe-content-bottom',
  '--ub-safe-content-left',
] as const

function clearSafeAreaCss(target: HTMLElement): void {
  for (const name of CSS_VARS) target.style.removeProperty(name)
}

function writeEdgeVars(
  target: HTMLElement,
  edge: Edge,
  totalValue: string,
  deviceValue: string,
  contentValue: string,
): void {
  target.style.setProperty(`--ub-safe-${edge}`, totalValue)
  target.style.setProperty(`--ub-safe-device-${edge}`, deviceValue)
  target.style.setProperty(`--ub-safe-content-${edge}`, contentValue)
}

function applySafeAreaCss(
  target: HTMLElement,
  area: SafeArea,
  input: { host?: SafeAreaLayers; override?: Partial<Insets>; css?: Insets },
): void {
  for (const edge of EDGES) {
    const overridden = input.override?.[edge] !== undefined
    if (overridden || input.host) {
      writeEdgeVars(target, edge, `${area.total[edge]}px`, `${area.device[edge]}px`, `${area.content[edge]}px`)
      continue
    }
    if (input.css) {
      const env = `env(safe-area-inset-${edge}, 0px)`
      writeEdgeVars(target, edge, env, env, '0px')
      continue
    }
    writeEdgeVars(target, edge, '0px', '0px', '0px')
  }
}

/**
 * Keeps CSS custom properties in sync with the layered safe-area snapshot.
 * Returns an unsubscribe that clears the properties.
 */
export function syncSafeAreaCss(bridge: Bridge, target?: HTMLElement | null, override?: Partial<Insets>): Unsubscribe {
  const el = target === undefined ? (typeof document !== 'undefined' ? document.documentElement : null) : target
  if (!el) return () => {}

  let featureOff: Unsubscribe | undefined

  const write = () => {
    const ready = bridge.getState().status === 'ready'
    const feature = ready ? bridge.feature('safeArea') : undefined
    const host = feature?.get()
    const win = el.ownerDocument.defaultView
    const css = readCssSafeArea(win)
    const area = resolveSafeArea({ host, override, css })
    applySafeAreaCss(el, area, { host, override, css })
  }

  const bind = () => {
    featureOff?.()
    featureOff = undefined
    const ready = bridge.getState().status === 'ready'
    const feature = ready ? bridge.feature('safeArea') : undefined
    if (feature) {
      featureOff = feature.subscribe(() => write())
    }
    write()
  }

  const offBridge = bridge.subscribe(bind)
  bind()

  return () => {
    offBridge()
    featureOff?.()
    clearSafeAreaCss(el)
  }
}

/** VK keyboard guard: bottoms above 150px are treated as the virtual keyboard. */
export function clampVkInsets(insets: Insets): Insets {
  if (insets.bottom <= 150) return insets
  return { ...insets, bottom: 0 }
}
