import { describe, expect, it, vi } from 'vitest'

import type { BackButtonFeature } from '../types'
import { BackButtonController } from './back-controller'

function fakeBack(): BackButtonFeature & { shown: boolean; click: () => void } {
  let handler: (() => void) | undefined
  let shown = false
  return {
    get shown() {
      return shown
    },
    show() {
      shown = true
    },
    hide() {
      shown = false
    },
    onClick(next) {
      handler = next
      return () => {
        if (handler === next) handler = undefined
      }
    },
    click() {
      handler?.()
    },
  }
}

describe('BackButtonController', () => {
  it('stacks LIFO and restores the previous handler on release', () => {
    const lower = vi.fn()
    const upper = vi.fn()
    const controller = new BackButtonController()
    controller.setMode('fallback')
    controller.acquire({ onClick: lower })
    const top = controller.acquire({ onClick: upper })
    controller.getSnapshot().press()
    expect(upper).toHaveBeenCalledTimes(1)
    expect(lower).not.toHaveBeenCalled()
    top.release()
    controller.getSnapshot().press()
    expect(lower).toHaveBeenCalledTimes(1)
  })

  it('shows and hides the native feature from the top visible entry', () => {
    const feature = fakeBack()
    const controller = new BackButtonController()
    controller.setFeature(feature)
    controller.setMode('native')
    const handle = controller.acquire({ onClick: () => {} })
    expect(feature.shown).toBe(true)
    handle.release()
    expect(feature.shown).toBe(false)
  })

  it('dispatches native clicks through the latest top onClick', () => {
    const feature = fakeBack()
    const first = vi.fn()
    const second = vi.fn()
    const controller = new BackButtonController()
    controller.setFeature(feature)
    controller.setMode('native')
    const handle = controller.acquire({ onClick: first })
    handle.update({ onClick: second })
    feature.click()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('ignores invisible top entries', () => {
    const visible = vi.fn()
    const controller = new BackButtonController()
    controller.setMode('fallback')
    controller.acquire({ onClick: visible })
    controller.acquire({ visible: false, onClick: () => {} })
    expect(controller.getSnapshot().visible).toBe(true)
    controller.getSnapshot().press()
    expect(visible).toHaveBeenCalledTimes(1)
  })
})
