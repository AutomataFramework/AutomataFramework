import type { HostStorage, KeyValue, HostPort } from '@automataframework/core'

export async function openStorage(storage: HostStorage, gameId: string): Promise<KeyValue> {
  const values = new Map(await storage.open(gameId))
  return {
    get: (key) => values.get(key) ?? null,
    set(key, value) {
      storage.write(key, value)
      values.set(key, value)
    },
    remove(key) {
      storage.write(key, null)
      values.delete(key)
    },
  }
}

export function watchActivity(platform: HostPort) {
  let paused = false
  let resumed: (() => void) | undefined
  let waiting = Promise.resolve()
  let changed: ((hidden: boolean) => void) | undefined
  let failed: (() => void) | undefined
  platform.lifecycle.onPause(() => {
    if (paused) return
    paused = true
    waiting = new Promise((resolve) => {
      resumed = resolve
    })
    changed?.(true)
    void platform.storage.flush().catch(() => failed?.())
  })
  platform.lifecycle.onResume(() => {
    paused = false
    resumed?.()
    changed?.(false)
  })
  return {
    paused: () => paused,
    visible: () => waiting,
    follow(onChange: (hidden: boolean) => void, onError: () => void) {
      changed = onChange
      failed = onError
      if (paused) changed(true)
    },
  }
}
