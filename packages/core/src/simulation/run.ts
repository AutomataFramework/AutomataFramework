import { checking, mode } from '../schedule/changes.ts'
import { contentSet } from '../content/load-game-content.ts'
import { Events } from '../engine/keys.ts'
import { planOf } from '../engine/plan.ts'
import type { EnginePlan, Simulation, SimulationView, SimulationState, EffectKey, SharedKey } from '../engine/types.ts'
import type { ContentKind } from '../content-set/registry.ts'
import type { ContentSet } from '../content-set/snapshot.ts'
import { changedContent } from '../content-set/snapshot.ts'
import { synchronous } from '../schedule/system-groups.ts'
import {
  type Context,
  type Inputs,
  clearInputs,
  createContext,
  existingWorld,
  release,
  reset,
  provide,
} from '../world/context.ts'
import { type Entities, restore, snapshot, entitiesOf } from '../world/snapshot.ts'
import type { Start } from '../world/types.ts'
import { inputFrame, startingPlayers, setInputs } from './input.ts'
import { resources } from './shared.ts'
import { validateData } from '../engine/validate.ts'

export function initialState<GameState>(start: Start, game: GameState): SimulationState<GameState> {
  return {
    tick: 0,
    seed: start.seed | 0,
    players: start.here?.map((id) => ({ id })) ?? Array.from({ length: start.players }, (_, id) => ({ id })),
    ...(start.here ? { places: start.players } : {}),
    outcome: null,
    physics: null,
    game,
  }
}

const active = Symbol('host simulation')
export function simulationOf(own: Context): Simulation | undefined {
  return own.parts.get(active) as Simulation | undefined
}

const control = Symbol('simulation')
export const saveRun = Symbol('save simulation')
export type SavedRun<GameState> = SimulationState<GameState> & { entities?: Entities }
export { checking }

export function runOf<GameState>(simulation: Simulation<GameState>) {
  return (simulation as ReturnType<typeof makeRun<GameState>>)[control]
}

export function makeRun<GameState>(
  plan: EnginePlan,
  content: ContentSet,
  initial: SimulationState<GameState>,
  legacy?: Context,
) {
  const own = legacy ?? createContext()
  const { schedule, observers, own: track } = planOf(plan)
  let state = initial
  let continuity = 0
  let status: 'ready' | 'running' | 'shut down' | 'destroyed' = 'ready'
  function check() {
    if (status === 'shut down' || status === 'destroyed') throw Error(`Simulation "${plan.id}" is ${status}.`)
  }
  function betweenTicks() {
    check()
    if (status === 'running') throw Error('Change the simulation only between ticks.')
  }
  function save(): SavedRun<GameState> {
    check()
    store.save(state)
    const world = existingWorld(own)
    const saved: SavedRun<GameState> = { ...state, game: store.savedGame(state.game) }
    if (world && entitiesOf(world).length) saved.entities = snapshot(world, legacy ? undefined : plan.traits)
    return saved
  }
  function bind() {
    if (!legacy || planOf(plan).game.shared?.length)
      Object.defineProperty(state, saveRun, { value: save, configurable: true })
  }
  function finish() {
    if (legacy) return
    store.save(state)
    if (checking && (mode === 'test' || state.tick % 60 === 0))
      validateData({ ...state, game: store.savedGame(state.game) }, 'state')
  }
  function shutdown() {
    if (status === 'shut down' || status === 'destroyed') return
    status = 'shut down'
    try {
      store.stop()
    } finally {
      reset(own)
    }
  }
  function destroy() {
    if (status === 'destroyed') return
    untrack()
    try {
      shutdown()
    } finally {
      status = 'destroyed'
      release(own)
    }
  }
  const reading = {
    plan,
    input: inputFrame(own),
    get state() {
      check()
      return state
    },
    get game() {
      check()
      return state.game
    },
    content<Value>(kind: ContentKind<Value> | string, id: string) {
      check()
      return (legacy ? contentSet(own) : content).get<Value>(typeof kind === 'string' ? { name: kind } : kind, id)
    },
    query: ((...terms) => {
      check()
      return own.world.query(...terms)
    }) as Simulation['query'],
    shared<Value>(key: SharedKey<Value>): Value {
      check()
      return store.shared(key)
    },
  }
  const view = Object.freeze(reading) as unknown as SimulationView<GameState>
  const simulation: Simulation<GameState> = {
    ...reading,
    get state() {
      check()
      return state
    },
    get game() {
      check()
      return state.game
    },
    get entities() {
      check()
      return own.world
    },
    spawn(...traits) {
      check()
      for (const item of traits) {
        const trait = Array.isArray(item) ? item[0] : 'relation' in item ? item.relation : item
        const name = 'traitName' in trait ? String(trait.traitName) : 'unnamed'
        if (!Object.is(plan.traits.get(name), trait))
          throw Error(`Register trait "${name}" with engine.traits() before spawning it.`)
      }
      return own.world.spawn(...traits)
    },
    trigger(event, payload, target) {
      check()
      if (event === Events.teleported || event === Events.contentReloaded) continuity++
      for (const observer of observers)
        if (observer.event === event) synchronous(observer.run(simulation, payload, target), event.name)
    },
    emit(key, item) {
      check()
      store.emit(key, item)
    },
    shutdown,
    destroy,
    [Symbol.dispose]: destroy,
  }
  const store = resources(simulation)
  const untrack = track(simulation)
  own.parts.set(active, simulation)
  const run = {
    correcting: false,
    invalidate() {
      continuity++
    },
    get continuity() {
      return continuity
    },
    beginTick: store.beginTick,
    clearEffects: store.clear,
    has(key: EffectKey<unknown>) {
      check()
      return store.has(key)
    },
    own,
    simulation,
    savedGame: () => store.savedGame(state.game),
    saveShared: store.save,
    restoreShared(next: SimulationState<GameState>) {
      store.stop()
      state = next
      bind()
      provide(own, store.start)
    },
    detach() {
      untrack()
      store.stop()
    },
    view,
    readInputs(inputs: Inputs) {
      betweenTicks()
      store.beginTick()
      const { holds, command } = planOf(plan).game
      const held: boolean[] = []
      if (holds) for (const { id } of state.players) held[id] = holds(view, id)
      setInputs(own, inputs, holds ? held : undefined)
      if (command)
        provide(own, () => {
          for (const { id } of state.players)
            for (const item of inputs[id]?.commands ?? []) {
              if (state.outcome) return
              command(simulation, item, id)
            }
        })
    },
    get state() {
      return state
    },
    save,
    replace(next: SimulationState<GameState>) {
      state = next
    },
    start(start: Start) {
      continuity++
      bind()
      status = 'running'
      try {
        provide(own, () => {
          store.start()
          schedule.onStart.run(view, undefined, simulation, start)
        })
        finish()
      } finally {
        if (status === 'running') status = 'ready'
      }
    },
    tick() {
      betweenTicks()
      status = 'running'
      try {
        if (legacy) schedule.onTick.run(view, undefined, simulation)
        else provide(own, () => schedule.onTick.run(view, undefined, simulation))
        state.tick++
        finish()
      } finally {
        if (status === 'running') status = 'ready'
      }
    },
    load(saved: SavedRun<GameState>) {
      betweenTicks()
      const { entities, ...rest } = structuredClone(saved)
      if (entities?.length || existingWorld(own)) {
        const back = restore(own.world, entities ?? [], plan.traits)
        if (!back.ok) return back
      }
      store.stop()
      clearInputs(own, true)
      Reflect.deleteProperty(state, saveRun)
      continuity++
      state = rest
      bind()
      provide(own, store.start)
      return { ok: true as const, state }
    },
    swap(next: ContentSet) {
      betweenTicks()
      const ids = changedContent(content, next, plan.kinds.values())
      content = next
      store.stop(true)
      simulation.trigger(Events.contentReloaded, { ids })
      return ids
    },
    take<Item>(key: EffectKey<Item>) {
      betweenTicks()
      return store.take(key)
    },
  }
  return Object.defineProperty(simulation, control, { value: run }) as Simulation<GameState> & { [control]: typeof run }
}

export function createSimulation<GameState = unknown>(
  plan: EnginePlan,
  content: ContentSet,
  given: Start,
): Simulation<GameState> {
  const start = startingPlayers(given)
  const simulation = makeRun(plan, content, initialState(start, {} as GameState))
  try {
    runOf(simulation).start(start)
    return simulation
  } catch (error) {
    simulation.destroy()
    throw error
  }
}

export function swapContent(simulation: Simulation, next: ContentSet): readonly string[] {
  return runOf(simulation).swap(next)
}
export function takeEffects<Item>(simulation: Simulation, key: EffectKey<Item>): Item[] {
  return runOf(simulation).take(key)
}
