import { queues } from '../events/effects.ts'
import { methodsOf } from '../engine/keys.ts'
import { planOf } from '../engine/plan.ts'
import { stopAll } from '../lib/stop-all.ts'
import type { SharedKey, Simulation, SimulationState, Json } from '../engine/types.ts'

export function resources(simulation: Simulation) {
  const { keys, game } = planOf(simulation.plan)
  const inGame = new Set<SharedKey<unknown>>(game.shared)
  let live = new Map<SharedKey<unknown>, unknown>()
  /** What frames of a paused game worked out from content that the simulation does not have yet. */
  let pausedCaches = new Map<SharedKey<unknown>, unknown>()
  const effects = queues(check)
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
  function stopPaused() {
    const stops = [...pausedCaches].toReversed().map(
      ([key, value]) =>
        () =>
          methodsOf(key).stop?.(value),
    )
    pausedCaches = new Map()
    stopAll(stops)
  }
  /** Runs `draw` with caches of its own. Those of the simulation stay as they are, for its next tick. */
  function withPausedCaches(draw: () => void) {
    const kept = live
    live = new Map([...[...kept].filter(([key]) => key.scope !== 'cache'), ...pausedCaches])
    try {
      draw()
    } finally {
      pausedCaches = new Map([...live].filter(([key]) => key.scope === 'cache'))
      for (const [key, value] of live) if (key.scope !== 'cache') kept.set(key, value)
      live = kept
    }
  }
  function stop(cachesOnly = false) {
    if (!cachesOnly) effects.clear()
    const stops = [stopPaused]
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
        state.physics = methodsOf(key).save(value) ?? null
        continue
      }
      const kept = methodsOf(key).save(value)
      if (kept === undefined) {
        if (state.shared) delete state.shared[key.name]
        if (state.shared && !Object.keys(state.shared).length) delete state.shared
        continue
      }
      const data: Record<string, Json> = (state.shared ??= Object.create(null))
      data[key.name] = kept
    }
  }
  function savedGame<GameState>(current: GameState): GameState {
    if (!inGame.size) return current
    const saved = { ...current }
    for (const key of inGame) {
      if (key.scope !== 'saved') continue
      const kept = methodsOf(key).save(shared(key))
      if (kept === undefined) Reflect.deleteProperty(saved as object, key.name)
      else Reflect.set(saved as object, key.name, kept)
    }
    return saved
  }
  return {
    savedGame,
    shared,
    stop,
    stopPaused,
    withPausedCaches,
    save,
    start() {
      for (const key of keys.values()) if ('scope' in key && key.scope === 'saved') shared(key)
      for (const key of inGame) if (key.scope === 'cache') shared(key)
    },
    ...effects,
  }
}
