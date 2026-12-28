import { createBridge, definePlatform, isUnibridgeError } from '@unibridge/core'
import type { Bridge, ButtonState, DialogState } from '@unibridge/core'
import { act, render, screen, waitFor } from '@testing-library/react'
import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { ControlSlot } from './control-slot'
import { useBackButton, useControl, useDialog, useMainButton, useSecondaryButton } from './hooks'
import { UnibridgeProvider } from './provider'

function browserBridge(): Bridge {
  return createBridge({ platforms: [], fallback: true })
}

function nativeBackBridge(): {
  bridge: Bridge
  backButton: { show: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn>; press?: () => void }
} {
  const backButton = { show: vi.fn(), hide: vi.fn(), press: undefined as undefined | (() => void) }
  const demo = definePlatform({
    id: 'demo',
    detect: () => true,
    load: async () => ({
      id: 'demo',
      connect: async () => ({
        launch: { platform: 'demo', os: 'web' as const },
        features: {
          backButton: {
            show: backButton.show,
            hide: backButton.hide,
            onClick(handler: () => void) {
              backButton.press = handler
              return () => {
                backButton.press = undefined
              }
            },
          },
          dialog: {
            alert: vi.fn(async () => {}),
            confirm: vi.fn(async () => true),
            show: vi.fn(async () => 'ok'),
          },
        },
        native: {},
      }),
    }),
  })
  return { bridge: createBridge({ platforms: [demo] }), backButton }
}

describe('React controls', () => {
  it('provider fallbacks render only in fallback mode without an active ControlSlot', async () => {
    const bridge = browserBridge()
    function MainFallback(state: ButtonState) {
      return (
        <button type="button" data-testid="fallback-only-main" onClick={state.press}>
          {state.text}
        </button>
      )
    }
    function Screen() {
      useMainButton({ text: 'Save', onClick: () => {} })
      return null
    }
    const view = render(
      <UnibridgeProvider bridge={bridge} fallbacks={{ mainButton: MainFallback }}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(view.getByTestId('fallback-only-main').textContent).toBe('Save'))
    view.unmount()
  })

  it('ControlSlot suppresses the provider fallback duplicate', async () => {
    const bridge = browserBridge()
    function MainFallback() {
      return <button type="button" data-testid="dup-provider-main" />
    }
    function Screen() {
      useMainButton({ text: 'Save', onClick: () => {} })
      return (
        <ControlSlot
          name="mainButton"
          render={(state) => (
            <button type="button" data-testid="dup-slot-main">
              {state.text}
            </button>
          )}
        />
      )
    }
    const view = render(
      <UnibridgeProvider bridge={bridge} fallbacks={{ mainButton: MainFallback }}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(view.getByTestId('dup-slot-main')).toBeTruthy())
    await waitFor(() => expect(view.queryByTestId('dup-provider-main')).toBeNull())
    view.unmount()
  })

  it('a later-mounted slot does not duplicate the provider fallback', async () => {
    const bridge = browserBridge()
    function MainFallback() {
      return <button type="button" data-testid="late-provider-main" />
    }
    function Screen() {
      useMainButton({ text: 'Late', onClick: () => {} })
      return (
        <ControlSlot
          name="mainButton"
          render={(state) => (
            <button type="button" data-testid="late-slot-main">
              {state.text}
            </button>
          )}
        />
      )
    }
    function App({ show }: { show: boolean }) {
      return (
        <UnibridgeProvider bridge={bridge} fallbacks={{ mainButton: MainFallback }}>
          {show ? <Screen /> : null}
        </UnibridgeProvider>
      )
    }
    const view = render(<App show={false} />)
    await waitFor(() => expect(bridge.getState().status).toBe('ready'))
    act(() => view.rerender(<App show={true} />))
    expect(view.queryByTestId('late-provider-main')).toBeNull()
    expect(view.getByTestId('late-slot-main').textContent).toBe('Late')
    view.unmount()
  })

  it('does not re-drive the native driver for an equal inline config', async () => {
    const sync = vi.fn()
    const hide = vi.fn()
    let press: (() => void) | undefined
    const demo = definePlatform({
      id: 'demo',
      detect: () => true,
      load: async () => ({
        id: 'demo',
        connect: async () => ({
          launch: { platform: 'demo', os: 'web' as const },
          features: {},
          drivers: {
            mainButton: {
              sync,
              hide,
              onClick(handler: () => void) {
                press = handler
                return () => {
                  if (press === handler) press = undefined
                }
              },
            },
          },
          native: {},
        }),
      }),
    })
    const bridge = createBridge({ platforms: [demo] })
    const clicks = vi.fn()
    function Screen({ label }: { label: string }) {
      useMainButton({ text: label, onClick: clicks })
      return null
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <Screen label="Save" />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('ready'))
    await waitFor(() => expect(sync).toHaveBeenCalled())
    const syncsAfterMount = sync.mock.calls.length

    // Same display fields, new inline object: the driver must not be re-driven.
    view.rerender(
      <UnibridgeProvider bridge={bridge}>
        <Screen label="Save" />
      </UnibridgeProvider>,
    )
    expect(sync.mock.calls.length).toBe(syncsAfterMount)

    // A real display change drives the driver again.
    view.rerender(
      <UnibridgeProvider bridge={bridge}>
        <Screen label="Send" />
      </UnibridgeProvider>,
    )
    const last = sync.mock.calls.at(-1)?.[0]
    expect(last?.text).toBe('Send')

    // The stable wrapper dispatches the latest inline handler.
    act(() => press?.())
    expect(clicks).toHaveBeenCalledTimes(1)
    view.unmount()
    expect(hide).toHaveBeenCalled()
  })

  it('ControlSlot returns null when inactive or not in fallback mode', async () => {
    const { bridge } = nativeBackBridge()
    function Screen() {
      useBackButton(() => {})
      return <ControlSlot name="backButton" render={() => <button type="button" data-testid="slot-back" />} />
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('ready'))
    expect(screen.queryByTestId('slot-back')).toBeNull()
  })

  it('useControl returns a cached snapshot and pending server snapshot shape', async () => {
    const bridge = browserBridge()
    const snaps: string[] = []
    function Screen() {
      const state = useControl('mainButton')
      snaps.push(`${state.mode}:${state.visible}:${state.text}`)
      useMainButton({ text: 'Go', onClick: () => {} })
      return <p data-testid="mode">{state.mode}</p>
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('mode').textContent).toBe('fallback'))
    expect(snaps[0]).toBe('pending:false:')
  })

  it('useMainButton and useSecondaryButton stack LIFO and keep a stable click handler', async () => {
    const bridge = browserBridge()
    const clicks: string[] = []
    function Screen() {
      const [label, setLabel] = useState('A')
      useMainButton({
        text: label,
        onClick: () => clicks.push(label),
      })
      useSecondaryButton({ text: 'Sec', onClick: () => clicks.push('sec') })
      const main = useControl('mainButton')
      const secondary = useControl('secondaryButton')
      return (
        <div>
          <button type="button" data-testid="relabel" onClick={() => setLabel('B')}>
            relabel
          </button>
          <button type="button" data-testid="press-main" onClick={main.press}>
            {main.text}
          </button>
          <button type="button" data-testid="press-sec" onClick={secondary.press}>
            {secondary.text}
          </button>
        </div>
      )
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('press-main').textContent).toBe('A'))
    act(() => screen.getByTestId('relabel').click())
    await waitFor(() => expect(screen.getByTestId('press-main').textContent).toBe('B'))
    act(() => screen.getByTestId('press-main').click())
    act(() => screen.getByTestId('press-sec').click())
    expect(clicks).toEqual(['B', 'sec'])
  })

  it('useBackButton stacks LIFO when a later screen mounts on top', async () => {
    const bridge = browserBridge()
    const order: string[] = []
    function Top() {
      useBackButton(() => order.push('top'))
      const state = useControl('backButton')
      return (
        <button type="button" data-testid="press-back" onClick={state.press}>
          back
        </button>
      )
    }
    function Root() {
      const [showTop, setShowTop] = useState(false)
      useBackButton(() => order.push('root'))
      return (
        <div>
          <button type="button" data-testid="push" onClick={() => setShowTop(true)}>
            push
          </button>
          {showTop ? <Top /> : null}
        </div>
      )
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <Root />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('push')).toBeTruthy())
    act(() => screen.getByTestId('push').click())
    await waitFor(() => expect(screen.getByTestId('press-back')).toBeTruthy())
    act(() => screen.getByTestId('press-back').click())
    expect(order).toEqual(['top'])
  })

  it('useDialog uses native feature when available', async () => {
    const { bridge } = nativeBackBridge()
    let dialogApi: ReturnType<typeof useDialog> | undefined
    function Screen() {
      dialogApi = useDialog()
      return null
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('ready'))
    await expect(dialogApi!.alert('hi')).resolves.toBeUndefined()
  })

  it('useDialog queues FIFO in fallback when a renderer is registered', async () => {
    const bridge = browserBridge()
    function DialogFallback(state: DialogState) {
      const current = state.current
      if (!current || current.kind !== 'alert') return null
      return (
        <button type="button" data-testid="dlg" onClick={() => current.resolve()}>
          {current.message}
        </button>
      )
    }
    function Screen() {
      const dialog = useDialog()
      return (
        <button
          type="button"
          data-testid="open"
          onClick={() => {
            void dialog.alert('one')
            void dialog.alert('two')
          }}
        >
          open
        </button>
      )
    }
    render(
      <UnibridgeProvider bridge={bridge} fallbacks={{ dialog: DialogFallback }}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('ready'))
    act(() => screen.getByTestId('open').click())
    await waitFor(() => expect(screen.getByTestId('dlg').textContent).toBe('one'))
    act(() => screen.getByTestId('dlg').click())
    await waitFor(() => expect(screen.getByTestId('dlg').textContent).toBe('two'))
  })

  it('useDialog rejects not_connected while pending and unsupported_feature without renderer', async () => {
    const bridge = browserBridge()
    let dialogApi: ReturnType<typeof useDialog> | undefined
    function Screen() {
      dialogApi = useDialog()
      return null
    }
    render(
      <UnibridgeProvider bridge={bridge} autoConnect={false} controls={{ eagerFallback: false }}>
        <Screen />
      </UnibridgeProvider>,
    )
    await expect(dialogApi!.alert('x')).rejects.toSatisfy(
      (error) => isUnibridgeError(error) && error.code === 'not_connected',
    )

    await act(async () => {
      await bridge.connect()
    })
    await expect(dialogApi!.alert('x')).rejects.toSatisfy(
      (error) => isUnibridgeError(error) && error.code === 'unsupported_feature',
    )
  })

  it('survives StrictMode double-mount without wiping a queued dialog', async () => {
    const bridge = browserBridge()
    function DialogFallback(state: DialogState) {
      if (!state.current || state.current.kind !== 'alert') return null
      return <p data-testid="strict-dlg">{state.current.message}</p>
    }
    function Screen() {
      const dialog = useDialog()
      return (
        <button type="button" data-testid="strict-open" onClick={() => void dialog.alert('keep')}>
          open
        </button>
      )
    }
    const view = render(
      <StrictMode>
        <UnibridgeProvider bridge={bridge} fallbacks={{ dialog: DialogFallback }}>
          <Screen />
        </UnibridgeProvider>
      </StrictMode>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('ready'))
    act(() => view.getByTestId('strict-open').click())
    await waitFor(() => expect(view.getByTestId('strict-dlg').textContent).toBe('keep'))
  })

  it('dispatches the new handler of each active control from the update layout effect', async () => {
    const bridge = createBridge({ platforms: [], fallback: true })
    const trace: string[] = []

    function Screen({ action }: { action: 'initial' | 'replacement' }) {
      const marker = useRef<HTMLDivElement>(null)
      useBackButton(() => trace.push(`back:${action}`))
      useMainButton({ text: 'Save', onClick: () => trace.push(`main:${action}`) })
      useSecondaryButton({ text: 'Cancel', onClick: () => trace.push(`secondary:${action}`) })
      const back = useControl('backButton')
      const main = useControl('mainButton')
      const secondary = useControl('secondaryButton')
      const ready = [back, main, secondary].every((state) => state.mode === 'fallback' && state.visible)

      useLayoutEffect(() => {
        if (ready && action === 'replacement') {
          trace.push(`layout:${marker.current?.textContent}`)
          back.press()
          main.press()
          secondary.press()
        }
      }, [action, back, main, ready, secondary])

      useEffect(() => {
        if (action === 'replacement') trace.push('passive:replacement')
      }, [action])

      return (
        <div ref={marker} data-ready={String(ready)}>
          {action}
          <button type="button" disabled={!ready} onClick={back.press}>
            Back
          </button>
          <button type="button" disabled={!ready} onClick={main.press}>
            Main
          </button>
          <button type="button" disabled={!ready} onClick={secondary.press}>
            Secondary
          </button>
        </div>
      )
    }

    function App({ action }: { action: 'initial' | 'replacement' }) {
      return (
        <UnibridgeProvider bridge={bridge}>
          <Screen action={action} />
        </UnibridgeProvider>
      )
    }

    const view = render(<App action="initial" />)
    try {
      await waitFor(() => expect(view.getByRole('button', { name: 'Main' }).hasAttribute('disabled')).toBe(false))
      view.getByRole('button', { name: 'Back' }).click()
      view.getByRole('button', { name: 'Main' }).click()
      view.getByRole('button', { name: 'Secondary' }).click()
      expect(trace.splice(0)).toEqual(['back:initial', 'main:initial', 'secondary:initial'])

      view.rerender(<App action="replacement" />)
      expect(trace).toEqual([
        'layout:replacementBackMainSecondary',
        'back:replacement',
        'main:replacement',
        'secondary:replacement',
        'passive:replacement',
      ])
    } finally {
      view.unmount()
    }
  })
})
