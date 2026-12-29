import { expect, test } from 'bun:test'
import { memoryHost } from '@automataframework/core'
import { browserHost } from '../../../src/platform/browser.ts'
import { createSafeStart } from '../../../src/startup/safe-start.ts'
import { openStorage, watchActivity } from '../../../src/platform/storage.ts'

test('writes are visible synchronously and pause flushes after the last save', async () => {
  const host = memoryHost()
  const calls: string[] = []
  let pause!: () => void
  let resume!: () => void
  const storage = {
    ...host.storage,
    write(key: string, value: string | null) {
      calls.push(key + '=' + value)
    },
    async flush() {
      calls.push('flush')
    },
  }
  const store = await openStorage(storage, 'game')
  const activity = watchActivity({
    ...host,
    storage,
    lifecycle: {
      onPause(listener) {
        pause = listener
        return () => {}
      },
      onResume(listener) {
        resume = listener
        return () => {}
      },
    },
  })
  activity.follow(
    (hidden) => {
      if (hidden) store.set('save', 'last')
    },
    () => {},
  )
  store.set('first', 'now')
  expect(store.get('first')).toBe('now')
  store.remove('first')
  expect(store.get('first')).toBeNull()
  pause()
  expect(activity.paused()).toBe(true)
  expect(calls).toEqual(['first=now', 'first=null', 'save=last', 'flush'])
  const visible = activity.visible()
  resume()
  await visible
  expect(activity.paused()).toBe(false)
})

test('reload protects startup without pausing gameplay until pagehide', async () => {
  const store = await openStorage(memoryHost().storage, 'game')
  const previous = { window: globalThis.window, document: globalThis.document }
  const page = Object.assign(new EventTarget(), { navigator: {} })
  Object.assign(globalThis, { window: page, document: Object.assign(new EventTarget(), { hidden: false }) })
  try {
    const host = browserHost()
    const activity = watchActivity(host)
    const safe = createSafeStart({ events: page, lifecycle: host.lifecycle, frame() {}, reload() {} })
    safe.open(store, 'game')
    expect(store.get('automata:game:start')).toBe('starting')
    page.dispatchEvent(new Event('beforeunload'))
    safe.failed()
    expect(store.get('automata:game:start')).toBeNull()
    expect(activity.paused()).toBe(false)
    page.dispatchEvent(new Event('pagehide'))
    expect(activity.paused()).toBe(true)
    page.dispatchEvent(new Event('pageshow'))
    expect(activity.paused()).toBe(false)
  } finally {
    Object.assign(globalThis, previous)
  }
})
