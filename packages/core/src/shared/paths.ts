import { checking } from '../lib/development.ts'
import { validateData } from '../engine/validate.ts'

export function storePaths() {
  const names = new WeakMap<object, string | null>()
  const pending = new Map<string, unknown>()
  const frozen = new WeakSet<object>()
  let warned = false

  function visit(value: unknown, path: string | null, name: string, track: boolean) {
    if (!value || typeof value !== 'object') return
    if (track) {
      if (names.get(value) === path) return
      names.set(value, path)
    } else if (!checking || frozen.has(value)) return
    const protect = checking && !Object.isFrozen(value)
    for (const key of Object.keys(value)) {
      const child = (value as Record<string, unknown>)[key]
      if (child && typeof child === 'object')
        visit(child, path === null || Array.isArray(value) ? null : path + '.' + key, name, track)
      if (protect)
        Object.defineProperty(value, key, {
          enumerable: true,
          get: () => child,
          set() {
            throw Error('Use set or setKey to change store "' + name + '".')
          },
        })
    }
    if (checking) {
      frozen.add(value)
      Object.freeze(value)
    }
  }

  return {
    record(name: string, value: unknown) {
      if (!checking) {
        pending.set(name, value)
        return
      }
      validateData(value, name)
      visit(value, name, name, true)
    },
    freeze(name: string, value: unknown) {
      visit(value, null, name, false)
      return value
    },
    nameOf(value: object) {
      if (pending.size) {
        for (const [name, root] of pending) visit(root, name, name, true)
        pending.clear()
      }
      const path = names.get(value)
      if (path === null && checking && !warned) {
        warned = true
        console.warn('Objects in a store list draw without blending. Use entities for smooth motion.')
      }
      return path
    },
  }
}
