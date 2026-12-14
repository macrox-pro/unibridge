import { createBridge, definePlatform } from '@unibridge/core'
import type { Bridge } from '@unibridge/core'
import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useBackButton, useBridgeState, useFeature } from './hooks'
import { UnibridgeProvider } from './provider'

function makeBridge(options?: { withCloud?: boolean }): {
  bridge: Bridge
  backButton: { show: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn>; press?: () => void }
  cloudStorage: { get: ReturnType<typeof vi.fn>; set: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> }
} {
  const backButton = { show: vi.fn(), hide: vi.fn(), press: undefined as undefined | (() => void) }
  const cloudStorage = {
    limits: Object.freeze({}),
    get: vi.fn(async () => null),
    set: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  }
  const demo = definePlatform({
    id: 'demo',
    detect: () => true,
    load: async () => ({
      id: 'demo',
      connect: async () => ({
        launch: { platform: 'demo', os: 'web' as const, user: { id: '1', firstName: 'Zed' } },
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
          ...(options?.withCloud ? { cloudStorage } : {}),
        },
        native: {},
      }),
    }),
  })
  return { bridge: createBridge({ platforms: [demo] }), backButton, cloudStorage }
}

function Status() {
  const state = useBridgeState()
  const links = useFeature('links')
  const back = useFeature('backButton')
  return (
    <p>
      {state.status}:{state.launch?.user?.firstName ?? '-'}:{links ? 'links' : 'no-links'}:{back ? 'back' : 'no-back'}
    </p>
  )
}

describe('UnibridgeProvider and hooks', () => {
  it('connects on mount and re-renders with launch data and features', async () => {
    const { bridge } = makeBridge()
    render(
      <UnibridgeProvider bridge={bridge}>
        <Status />
      </UnibridgeProvider>,
    )
    expect(screen.getByText(/^idle|connecting/)).toBeTruthy()
    await waitFor(() => expect(screen.getByText('ready:Zed:no-links:back')).toBeTruthy())
  })

  it('throws a helpful error outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Status />)).toThrowError(/inside <UnibridgeProvider>/)
    spy.mockRestore()
  })

  it('manages the back button for the lifetime of the component', async () => {
    const { bridge, backButton } = makeBridge()
    const onBack = vi.fn()
    function Screen() {
      useBackButton(onBack)
      return null
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <Screen />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(backButton.show).toHaveBeenCalled())
    act(() => backButton.press?.())
    expect(onBack).toHaveBeenCalledTimes(1)
    view.unmount()
    expect(backButton.hide).toHaveBeenCalled()
  })

  it('keeps the back button shown when the handler changes across renders', async () => {
    const { bridge, backButton } = makeBridge()
    const calls: string[] = []
    function Screen({ tag }: { tag: string }) {
      useBackButton(() => calls.push(tag))
      return null
    }
    const view = render(
      <UnibridgeProvider bridge={bridge}>
        <Screen tag="first" />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(backButton.show).toHaveBeenCalledTimes(1))

    view.rerender(
      <UnibridgeProvider bridge={bridge}>
        <Screen tag="second" />
      </UnibridgeProvider>,
    )
    expect(backButton.show).toHaveBeenCalledTimes(1)
    expect(backButton.hide).not.toHaveBeenCalled()

    act(() => backButton.press?.())
    expect(calls).toEqual(['second'])
    view.unmount()
    expect(backButton.hide).toHaveBeenCalledTimes(1)
  })

  it('surfaces connection errors through state without throwing', async () => {
    const bridge = createBridge({ platforms: [], fallback: false })
    render(
      <UnibridgeProvider bridge={bridge}>
        <Status />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(bridge.getState().status).toBe('error'))
  })

  it("useFeature('cloudStorage') is the object when ready and undefined otherwise", async () => {
    const { bridge, cloudStorage } = makeBridge({ withCloud: true })
    function Cloud() {
      const cloud = useFeature('cloudStorage')
      return <p>{cloud ? 'cloud' : 'no-cloud'}</p>
    }
    render(
      <UnibridgeProvider bridge={bridge}>
        <Cloud />
      </UnibridgeProvider>,
    )
    expect(screen.getByText('no-cloud')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('cloud')).toBeTruthy())
    expect(bridge.feature('cloudStorage')).toBe(cloudStorage)

    const without = makeBridge()
    function Empty() {
      const cloud = useFeature('cloudStorage')
      return <p>{cloud ? 'cloud' : 'no-cloud'}</p>
    }
    render(
      <UnibridgeProvider bridge={without.bridge}>
        <Empty />
      </UnibridgeProvider>,
    )
    await waitFor(() => expect(screen.getByText('no-cloud')).toBeTruthy())
  })
})
