import type { HostPort, HostStorage } from '@automataframework/core'
import { deviceCanBuzz } from './buzz.ts'
import { browserScreen } from './screen.ts'
import { deliverFile } from './delivery.ts'

function browserStorage(): HostStorage {
  let storage: Storage | undefined
  return {
    async open(gameId) {
      const entries = new Map<string, string>()
      try {
        storage = globalThis.localStorage
        for (let index = 0; index < storage.length; index++) {
          const key = storage.key(index)
          if (!key?.startsWith(`automata:${gameId}:`)) continue
          const value = storage.getItem(key)
          if (value !== null) entries.set(key, value)
        }
      } catch {
        storage = undefined
      }
      return entries
    },
    write(key, value) {
      // Synchronous quota errors let the save writer retry without a thumbnail.
      if (!storage) throw Error('Storage is unavailable.')
      if (value === null) storage.removeItem(key)
      else storage.setItem(key, value)
    },
    async flush() {},
  }
}

function activity(pausing: boolean, listener: () => void) {
  let hidden = document.hidden
  const update = (next: boolean) => {
    if (hidden === next) return
    hidden = next
    if (hidden === pausing) listener()
  }
  const controller = new AbortController()
  const options = { signal: controller.signal }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden && !hidden && !pausing) listener()
      else update(document.hidden)
    },
    options,
  )
  window.addEventListener('beforeunload', () => update(true), options)
  window.addEventListener('pagehide', () => update(true), options)
  window.addEventListener('pageshow', () => update(document.hidden), options)
  return () => controller.abort()
}

/** Creates a host backed by browser services. */
export function browserHost(): HostPort {
  const screen = browserScreen()
  const haptics = deviceCanBuzz()
  return {
    id: 'web',
    can: { fullscreen: screen.enabled, saveFiles: 'device', haptics, externalLinks: true, purchases: false },
    storage: browserStorage(),
    screen,
    deliver: deliverFile(),
    lifecycle: {
      onPause: (listener) => activity(true, listener),
      onResume: (listener) => activity(false, listener),
    },
    haptic({ strength, milliseconds }) {
      navigator.vibrate?.(Math.round(strength * milliseconds))
    },
    async ready() {},
  }
}
