import type { HostPort } from './host.ts'

const ignore = () => () => {}

/**
 * Creates an in-memory host with configurable ownership.
 * @param options - Initially owned content.
 */
export function memoryHost(options: { owned?: readonly string[] } = {}): HostPort {
  const games = new Map<string, Map<string, string>>()
  let values: Map<string, string>
  const owned = options.owned && Object.freeze([...options.owned])
  const changes = new Set<() => void>()
  let full = false
  return {
    id: 'memory',
    can: { fullscreen: true, saveFiles: 'none', haptics: true, externalLinks: false, purchases: false },
    storage: {
      async open(gameId) {
        values = games.get(gameId) ?? new Map()
        games.set(gameId, values)
        return new Map(values)
      },
      write(key, value) {
        if (value === null) values.delete(key)
        else values.set(key, value)
      },
      async flush() {},
    },
    async deliver() {
      return { how: 'refused', reason: 'No device is connected.' }
    },
    screen: {
      get full() {
        return full
      },
      async setFull(next) {
        if (full !== next) {
          full = next
          for (const changed of changes) changed()
        }
        return true
      },
      safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
      async lockOrientation() {
        return false
      },
      onChange(listener) {
        changes.add(listener)
        return () => changes.delete(listener)
      },
    },
    lifecycle: { onPause: ignore, onResume: ignore },
    haptic() {},
    ...(owned && { store: { owned: async () => owned, buy: async () => 'failed' as const, onChange: ignore } }),
    async ready() {},
  }
}
