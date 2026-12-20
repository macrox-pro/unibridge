import { describe, expect, it, vi } from 'vitest'

import type { ButtonDriver, ButtonState } from '../types'
import { ButtonController } from './button-controller'

function fakeDriver(): ButtonDriver & {
  states: ButtonState[]
  hidden: number
  click: () => void
} {
  let handler: (() => void) | undefined
  const states: ButtonState[] = []
  let hidden = 0
  return {
    states,
    get hidden() {
      return hidden
    },
    sync(state) {
      states.push(state)
    },
    hide() {
      hidden += 1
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

describe('ButtonController', () => {
  it('keeps LIFO order and restores the entry below on release', () => {
    const controller = new ButtonController()
    controller.setMode('fallback')
    const lower = controller.acquire({ text: 'Lower', onClick: () => {} })
    const upper = controller.acquire({ text: 'Upper', onClick: () => {} })
    expect(controller.getSnapshot().text).toBe('Upper')
    upper.release()
    expect(controller.getSnapshot().text).toBe('Lower')
    lower.release()
    expect(controller.getSnapshot().visible).toBe(false)
  })

  it('skips invisible entries when picking the top visible config', () => {
    const controller = new ButtonController()
    controller.setMode('fallback')
    controller.acquire({ text: 'Visible', onClick: () => {} })
    controller.acquire({ text: 'Hidden', visible: false, onClick: () => {} })
    expect(controller.getSnapshot()).toMatchObject({ visible: true, text: 'Visible' })
  })

  it('update mutates in place without changing stack order', () => {
    const controller = new ButtonController()
    controller.setMode('fallback')
    const a = controller.acquire({ text: 'A', onClick: () => {} })
    controller.acquire({ text: 'B', onClick: () => {} })
    a.update({ text: 'A2', onClick: () => {} })
    expect(controller.getSnapshot().text).toBe('B')
  })

  it('press is a no-op when disabled or loading', () => {
    const onClick = vi.fn()
    const controller = new ButtonController()
    controller.setMode('fallback')
    controller.acquire({ text: 'Go', disabled: true, onClick })
    controller.getSnapshot().press()
    expect(onClick).not.toHaveBeenCalled()
    controller.acquire({ text: 'Load', loading: true, onClick })
    controller.getSnapshot().press()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('binds native click once and uses the latest onClick', () => {
    const driver = fakeDriver()
    const first = vi.fn()
    const second = vi.fn()
    const controller = new ButtonController()
    controller.setDriver(driver)
    controller.setMode('native')
    const handle = controller.acquire({ text: 'Save', onClick: first })
    expect(driver.states.at(-1)?.text).toBe('Save')
    handle.update({ text: 'Save', onClick: second })
    driver.click()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('hides the native driver when no visible entry remains', () => {
    const driver = fakeDriver()
    const controller = new ButtonController()
    controller.setDriver(driver)
    controller.setMode('native')
    const handle = controller.acquire({ text: 'Save', onClick: () => {} })
    const before = driver.hidden
    handle.release()
    expect(driver.hidden).toBeGreaterThan(before)
  })

  it('hides the previous driver when swapping in native mode', () => {
    const first = fakeDriver()
    const second = fakeDriver()
    const controller = new ButtonController()
    controller.setDriver(first)
    controller.setMode('native')
    controller.acquire({ text: 'Save', onClick: () => {} })
    expect(first.states.at(-1)?.visible).toBe(true)
    controller.setDriver(second)
    expect(first.hidden).toBeGreaterThan(0)
    expect(second.states.at(-1)?.visible).toBe(true)
  })

  it('the same driver is a no-op', () => {
    const driver = fakeDriver()
    const controller = new ButtonController()
    controller.setDriver(driver)
    controller.setMode('native')
    controller.acquire({ text: 'Save', onClick: () => {} })
    const syncsBefore = driver.states.length
    const hiddenBefore = driver.hidden
    controller.setDriver(driver)
    expect(driver.states.length).toBe(syncsBefore)
    expect(driver.hidden).toBe(hiddenBefore)
  })

  it('tracks active slots', () => {
    const controller = new ButtonController()
    expect(controller.hasActiveSlot()).toBe(false)
    const off = controller.registerSlot()
    expect(controller.hasActiveSlot()).toBe(true)
    off()
    expect(controller.hasActiveSlot()).toBe(false)
  })
})
