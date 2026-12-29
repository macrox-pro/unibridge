import type {
  AdapterSession,
  Environment,
  FeatureMap,
  FullscreenFeature,
  FullscreenOptions,
  FullscreenSnapshot,
  Unsubscribe,
} from './types'

/** Shared snapshot store used by host adapters, the mock and core composition. */
export interface FullscreenStore {
  feature: FullscreenFeature
  set(value: FullscreenSnapshot | undefined): void
  clear(): void
}

export function createFullscreenStore(initial?: FullscreenSnapshot): FullscreenStore {
  let current = initial === undefined ? undefined : { fullscreen: initial.fullscreen, scope: initial.scope }
  const handlers = new Set<(value: FullscreenSnapshot | undefined) => void>()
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
      if (current === value) return
      const next = value === undefined ? undefined : { fullscreen: value.fullscreen, scope: value.scope }
      if (
        current !== undefined &&
        next !== undefined &&
        current.fullscreen === next.fullscreen &&
        current.scope === next.scope
      ) {
        return
      }
      current = next
      for (const handler of handlers) handler(current)
    },
    clear() {
      handlers.clear()
    },
  }
}

function readBrowserDocument(win: Environment['window']): Document | undefined {
  try {
    const document = win?.document
    if (!document) return undefined
    if (document.fullscreenEnabled !== true) return undefined
    if (!('fullscreenElement' in document)) return undefined
    const element = document.fullscreenElement
    if (element !== null && typeof element !== 'object') return undefined
    if (typeof document.addEventListener !== 'function') return undefined
    if (typeof document.removeEventListener !== 'function') return undefined
    return document
  } catch {
    return undefined
  }
}

/**
 * Composes the adapter's host fullscreen feature with the browser document
 * target according to the bridge fullscreen options. Host adapters own host
 * scopes; core owns precedence, deduplication and listener cleanup.
 */
export function composeFullscreenSession(
  session: AdapterSession,
  env: Environment,
  option: false | FullscreenOptions | undefined,
): AdapterSession {
  const features: Partial<FeatureMap> = { ...session.features }
  if (option === false) {
    delete features.fullscreen
    return { ...session, features }
  }

  const policy = option?.policy ?? 'host-first'
  let hostFeature = policy === 'browser-only' ? undefined : session.features.fullscreen
  let browserDocument = policy === 'host-only' ? undefined : readBrowserDocument(env.window)
  if (hostFeature === undefined && browserDocument === undefined) {
    delete features.fullscreen
    return { ...session, features }
  }

  const store = createFullscreenStore()
  const resolveTarget = option?.resolveBrowserTarget
  let disposed = false

  const readBrowser = (): FullscreenSnapshot | undefined => {
    if (!browserDocument) return undefined
    try {
      const target = resolveTarget ? resolveTarget(browserDocument) : browserDocument.documentElement
      if (!target) return undefined
      const element = browserDocument.fullscreenElement
      if (element !== null && typeof element !== 'object') return undefined
      return { fullscreen: element === target, scope: 'document-target' }
    } catch {
      return undefined
    }
  }

  const read = (): FullscreenSnapshot | undefined => {
    const host = hostFeature?.get()
    if (host !== undefined) return host
    return readBrowser()
  }

  const refresh = (): void => {
    if (disposed) return
    store.set(read())
  }

  let offHost: Unsubscribe | undefined
  if (hostFeature) {
    offHost = hostFeature.subscribe(refresh)
  }

  let browserListening = false
  if (browserDocument) {
    try {
      browserDocument.addEventListener('fullscreenchange', refresh)
      browserListening = true
    } catch {
      browserDocument = undefined
    }
  }

  if (hostFeature === undefined && browserDocument === undefined) {
    offHost?.()
    delete features.fullscreen
    return { ...session, features }
  }

  store.set(read())
  features.fullscreen = store.feature

  const originalDispose = session.dispose
  return {
    ...session,
    features,
    dispose() {
      if (!disposed) {
        disposed = true
        offHost?.()
        if (browserDocument && browserListening) {
          try {
            browserDocument.removeEventListener('fullscreenchange', refresh)
          } catch {
            // The document may be torn down; subscriptions are already released.
          }
        }
        store.clear()
      }
      originalDispose?.()
    },
  }
}
