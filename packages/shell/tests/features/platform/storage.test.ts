import { expect, test } from 'bun:test'
import { memoryHost } from '@automataframework/core'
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
