import { UnibridgeError } from './errors'
import type {
  AdapterSession,
  Environment,
  FeatureMap,
  FullscreenFeature,
  FullscreenOptions,
  FullscreenSnapshot,
  Unsubscribe,
} from './types'

function fullscreenFailure(message: string, cause: unknown): UnibridgeError {
  if (cause instanceof UnibridgeError) return cause
  return new UnibridgeError('request_failed', message, { cause })
}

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
    const browser = readBrowser()
    if (host?.fullscreen) return host
    if (browser?.fullscreen) return browser
    return host ?? browser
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

  const requestBrowser = browserDocument
    ? (): Promise<void> => {
        try {
          const target = resolveTarget ? resolveTarget(browserDocument!) : browserDocument!.documentElement
          if (!target || typeof target.requestFullscreen !== 'function') {
            return Promise.reject(
              new UnibridgeError('unsupported_feature', 'Browser fullscreen request is unavailable'),
            )
          }
          if (browserDocument!.fullscreenElement === target) return Promise.resolve()
          return Promise.resolve(target.requestFullscreen()).catch((cause: unknown) => {
            throw fullscreenFailure('Browser fullscreen request failed', cause)
          })
        } catch (cause) {
          return Promise.reject(fullscreenFailure('Browser fullscreen request failed', cause))
        }
      }
    : undefined

  const exitBrowser = browserDocument
    ? (): Promise<void> => {
        try {
          const target = resolveTarget ? resolveTarget(browserDocument!) : browserDocument!.documentElement
          if (!target) {
            return Promise.reject(new UnibridgeError('unsupported_feature', 'Browser fullscreen target is unavailable'))
          }
          if (browserDocument!.fullscreenElement !== target) return Promise.resolve()
          if (typeof browserDocument!.exitFullscreen !== 'function') {
            return Promise.reject(new UnibridgeError('unsupported_feature', 'Browser fullscreen exit is unavailable'))
          }
          return Promise.resolve(browserDocument!.exitFullscreen()).catch((cause: unknown) => {
            throw fullscreenFailure('Browser fullscreen exit failed', cause)
          })
        } catch (cause) {
          return Promise.reject(fullscreenFailure('Browser fullscreen exit failed', cause))
        }
      }
    : undefined

  const requestHost = hostFeature?.request ? () => hostFeature.request!() : undefined
  const exitHost = hostFeature?.exit ? () => hostFeature.exit!() : undefined
  const requestSource =
    policy === 'browser-only' ? requestBrowser : policy === 'host-only' ? requestHost : (requestHost ?? requestBrowser)
  const exitSource =
    policy === 'browser-only' ? exitBrowser : policy === 'host-only' ? exitHost : (exitHost ?? exitBrowser)
  let pending: { target: boolean; promise: Promise<void>; finish: (failure?: { error: unknown }) => void } | undefined
  const transition = (target: boolean, command: () => Promise<void>): Promise<void> => {
    if (disposed) return Promise.reject(new UnibridgeError('not_connected', 'Fullscreen session is disposed'))
    if (pending) {
      return pending.target === target
        ? pending.promise
        : Promise.reject(new UnibridgeError('request_failed', 'Another fullscreen transition is in progress'))
    }
    let resolve!: () => void
    let reject!: (error: unknown) => void
    const promise = new Promise<void>((onResolve, onReject) => {
      resolve = onResolve
      reject = onReject
    })
    const finish = (failure?: { error: unknown }) => {
      if (pending?.promise !== promise) return
      pending = undefined
      if (failure) reject(failure.error)
      else resolve()
    }
    pending = { target, promise, finish }
    try {
      Promise.resolve(command()).then(
        () => finish(),
        (error: unknown) => finish({ error }),
      )
    } catch (error) {
      finish({ error })
    }
    return promise
  }
  const request = requestSource
    ? (): Promise<void> => transition(true, () => (read()?.fullscreen ? Promise.resolve() : requestSource()))
    : undefined
  const exit = exitSource
    ? (): Promise<void> =>
        transition(false, () => {
          const snapshot = read()
          if (snapshot && !snapshot.fullscreen) return Promise.resolve()
          if (policy === 'browser-only') return exitBrowser!()
          if (policy === 'host-only') return exitHost!()
          if (snapshot?.fullscreen && snapshot.scope === 'document-target') {
            return (
              exitBrowser?.() ??
              Promise.reject(
                new UnibridgeError('unsupported_feature', 'Browser fullscreen cannot exit the active target'),
              )
            )
          }
          if (snapshot?.fullscreen && snapshot.scope !== 'document-target') {
            return (
              exitHost?.() ??
              Promise.reject(
                new UnibridgeError('unsupported_feature', 'The active host fullscreen source cannot exit fullscreen'),
              )
            )
          }
          return exitHost?.() ?? exitBrowser!()
        })
    : undefined
  features.fullscreen = {
    ...store.feature,
    ...(request ? { request } : {}),
    ...(exit ? { exit } : {}),
  }

  const originalDispose = session.dispose
  return {
    ...session,
    features,
    dispose() {
      if (!disposed) {
        disposed = true
        pending?.finish({ error: new UnibridgeError('not_connected', 'Fullscreen transition interrupted by dispose') })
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
