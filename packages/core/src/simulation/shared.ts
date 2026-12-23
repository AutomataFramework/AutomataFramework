import { methodsOf } from '../engine/keys.ts'
import { planOf, stopAll } from '../engine/plan.ts'
import type { SharedKey, Simulation, SimulationState, EffectKey, Json } from '../engine/types.ts'

export function resources(simulation: Simulation) {
  const { keys, game } = planOf(simulation.plan)
  const inGame = new Set<SharedKey<unknown>>(game.shared)
  const live = new Map<SharedKey<unknown>, unknown>()
  const effects = new Map<EffectKey<unknown>, unknown[]>()
  const creating = new Set<SharedKey<unknown>>()
  function check(key: { name: string }) {
    if (keys.get(key.name) !== key) throw Error(`Register "${key.name}" with engine.shared() before using it.`)
  }
  function shared<Value>(key: SharedKey<Value>): Value {
    check(key)
    if (live.has(key)) return live.get(key) as Value
    if (creating.has(key)) throw Error(`Circular shared dependency on "${key.name}".`)
    creating.add(key)
    try {
      const methods = methodsOf(key)
      const saved = inGame.has(key)
        ? (simulation.game as Record<string, Json>)
        : key.name === 'physics' && simulation.state.physics !== null
          ? { physics: simulation.state.physics as Json }
          : simulation.state.shared
      const value =
        key.scope === 'saved' && saved && Object.hasOwn(saved, key.name)
          ? methods.load(saved[key.name]!, simulation)
          : methods.create(simulation)
      if (inGame.has(key))
        Object.defineProperty(simulation.game, key.name, {
          get: () => shared(key),
          configurable: true,
          enumerable: key.scope === 'saved',
        })
      live.set(key, value)
      return value as Value
    } finally {
      creating.delete(key)
    }
  }
  function stop(cachesOnly = false) {
    if (!cachesOnly) effects.clear()
    const stops = []
    for (const [key, value] of [...live].toReversed()) {
      if (cachesOnly && key.scope !== 'cache') continue
      live.delete(key)
      stops.push(() => methodsOf(key).stop?.(value))
    }
    stopAll(stops)
  }
  function save(state: SimulationState) {
    for (const [key, value] of live) {
      if (key.scope === 'cache' || inGame.has(key)) continue
      if (key.name === 'physics') {
        state.physics = methodsOf(key).save(value)
        continue
      }
      const data: Record<string, Json> = (state.shared ??= Object.create(null))
      data[key.name] = methodsOf(key).save(value)
    }
  }
  function savedGame<GameState>(current: GameState): GameState {
    if (!inGame.size) return current
    const saved = { ...current }
    for (const key of inGame) {
      if (key.scope === 'saved') Reflect.set(saved as object, key.name, methodsOf(key).save(shared(key)))
    }
    return saved
  }
  return {
    savedGame,
    shared,
    stop,
    save,
    start() {
      for (const key of keys.values()) if ('scope' in key && key.scope === 'saved') shared(key)
      for (const key of inGame) if (key.scope === 'cache') shared(key)
    },
    emit<Item>(key: EffectKey<Item>, item: Item) {
      check(key)
      const queue = effects.get(key) ?? []
      if (key.keep === 'latest') queue.length = 0
      queue.push(item)
      effects.set(key, queue)
    },
    take<Item>(key: EffectKey<Item>): Item[] {
      check(key)
      const items = effects.get(key) ?? []
      effects.delete(key)
      return items as Item[]
    },
  }
}
