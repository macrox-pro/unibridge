import type { Unsubscribe, ViewportFeature, ViewportSnapshot } from './types'

/** A usable CSS-pixel viewport dimension: finite and greater than zero. */
export function isValidViewportDimension(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/**
 * Reads the browser viewport: `visualViewport` when both dimensions are usable,
 * otherwise `innerWidth` / `innerHeight`. Returns `undefined` without a window
 * or when no complete positive pair exists.
 */
export function readBrowserViewport(win?: Window | null): ViewportSnapshot | undefined {
  if (!win) return undefined
  const visual = win.visualViewport
  if (visual && isValidViewportDimension(visual.width) && isValidViewportDimension(visual.height)) {
    return { width: visual.width, height: visual.height }
  }
  if (isValidViewportDimension(win.innerWidth) && isValidViewportDimension(win.innerHeight)) {
    return { width: win.innerWidth, height: win.innerHeight }
  }
  return undefined
}

export interface ResolveViewportInput {
  override?: Partial<ViewportSnapshot>
  host?: Partial<ViewportSnapshot>
  browser?: Partial<ViewportSnapshot>
}

/**
 * Resolves each viewport dimension independently with precedence
 * override → host → browser. Invalid or missing values are skipped; a complete
 * valid pair is required or the result is `undefined`.
 */
export function resolveViewport(input: ResolveViewportInput = {}): ViewportSnapshot | undefined {
  const width = [input.override?.width, input.host?.width, input.browser?.width].find(isValidViewportDimension)
  const height = [input.override?.height, input.host?.height, input.browser?.height].find(isValidViewportDimension)
  if (width === undefined || height === undefined) return undefined
  return { width, height }
}

/** Shared snapshot store used by adapters and the mock host. */
export interface ViewportStore {
  feature: ViewportFeature
  set(value: ViewportSnapshot | undefined): void
  clear(): void
}

export function createViewportStore(initial?: ViewportSnapshot): ViewportStore {
  let current = initial
  const handlers = new Set<(value: ViewportSnapshot | undefined) => void>()
  return {
    feature: {
      get: () => current,
      subscribe(handler): Unsubscribe {
        handlers.add(handler)
        return () => {
          handlers.delete(handler)
        }
      },
    },
    set(value) {
      const unchanged =
        current === value ||
        (current !== undefined &&
          value !== undefined &&
          current.width === value.width &&
          current.height === value.height)
      if (unchanged) return
      current = value
      for (const handler of handlers) handler(current)
    },
    clear() {
      handlers.clear()
    },
  }
}
