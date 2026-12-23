import type { EffectKey } from '../engine/types.ts'

const policy = Symbol('built-in queue')
type Policy<Item> = {
  tick?: boolean
  add(items: Item[], item: Item): void
}
export function request<Item>(name: string, options: Policy<Item> | number): EffectKey<Item> {
  const rules: Policy<Item> =
    typeof options === 'number'
      ? {
          add(items, item) {
            if (items.length === options) items.shift()
            items.push(item)
          },
        }
      : options
  return Object.freeze({ name, keep: 'every' as const, [policy]: rules })
}

export function queues(check: (key: EffectKey<unknown>) => void) {
  const pending = new Map<EffectKey<unknown>, unknown[]>()
  function rules<Item>(key: EffectKey<Item> & { [policy]?: Policy<Item> }) {
    if (!key[policy]) check(key)
    return key[policy]
  }
  return {
    pending: pending as ReadonlyMap<unknown, unknown>,
    clear: () => pending.clear(),
    beginTick() {
      for (const key of pending.keys()) if (rules(key)?.tick) pending.delete(key)
    },
    has: (key: EffectKey<unknown>) => pending.has(key),
    emit<Item>(key: EffectKey<Item>, item: Item) {
      const custom = rules(key)
      const items = (pending.get(key) ?? []) as Item[]
      if (custom) custom.add(items, item)
      else {
        if (key.keep === 'latest') items.length = 0
        items.push(item)
      }
      pending.set(key, items)
    },
    take<Item>(key: EffectKey<Item>): Item[] {
      rules(key)
      const items = pending.get(key) ?? []
      pending.delete(key)
      return items as Item[]
    },
  }
}
