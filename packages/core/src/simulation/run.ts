import type { Entity } from 'koota'
import { checking, mode } from '../lib/development.ts'
import { stopAll } from '../lib/stop-all.ts'
import { sceneChanges } from '../scenes/scenes.ts'
import { advanceTweens } from '../tweens/tweens.ts'
import { contentSet } from '../content/load-game-content.ts'
import { Events } from '../engine/keys.ts'
import { eventTrigger } from '../events/observers.ts'
import { planOf } from '../engine/plan.ts'
import type { EnginePlan, Simulation, SimulationView, SimulationState, EffectKey, SharedKey } from '../engine/types.ts'
import type { ContentKind } from '../content-set/registry.ts'
import type { ContentSet } from '../content-set/snapshot.ts'
import { changedContent } from '../content-set/snapshot.ts'
import {
  type SimulationHost,
  type Inputs,
  clearInputs,
  createSimulationHost,
  existingWorld,
  emptyHost,
  bindHost,
  setWorldRules,
} from '../world/host.ts'
import { checkWorldTraits } from '../world/world.ts'
import { checkGiven } from '../world/traits.ts'
import type { Entities } from '../world/snapshot.ts'
import type { Start } from '../world/types.ts'
import { inputFrame, startingPlayers, setInputs } from './input.ts'
import { loadedState, savedState } from '../tweens/saved.ts'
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
export function simulationOf(own: SimulationHost): Simulation | undefined {
  return own.parts.get(active) as Simulation | undefined
}

const control = Symbol('simulation')
export const saveRun = Symbol('save simulation')
export type SavedRun<GameState> = SimulationState<GameState> & { entities?: Entities }

export function runOf<GameState>(simulation: Simulation<GameState>) {
  return (simulation as ReturnType<typeof makeRun<GameState>>)[control]
}

export function makeRun<GameState>(
  plan: EnginePlan,
  content: ContentSet,
  initial: SimulationState<GameState>,
  legacy?: SimulationHost,
) {
  const own = legacy ?? createSimulationHost()
  const { schedule, own: track } = planOf(plan)
  let state = initial
  let continuity = 0
  let status: 'ready' | 'running' | 'shut down' | 'destroyed' = 'ready'
  function check() {
    if (status === 'destroyed') throw Error(`Simulation "${plan.id}" is destroyed.`)
    if (status === 'shut down')
      throw Error(`Simulation "${plan.id}" is shut down. Start it again with restartSimulation.`)
  }
  function betweenTicks() {
    check()
    if (status === 'running') throw Error('Change the simulation only between ticks.')
  }
  function save(): SavedRun<GameState> {
    check()
    store.save(state)
    return savedState({ ...state, game: store.savedGame(state.game) }, own)
  }
  function bind() {
    bindHost(state, own)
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
    stopAll([scenes.reset, store.stop, () => emptyHost(own)])
  }
  function destroy() {
    if (status === 'destroyed') return
    untrack()
    try {
      stopAll([shutdown, own.destroy])
    } finally {
      status = 'destroyed'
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
      checkGiven(traits, plan.traits)
      return own.world.spawn(...traits)
    },
    trigger(event, payload, target) {
      check()
      if (event === Events.teleported || event === Events.contentReloaded) continuity++
      notify(event, payload, target)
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
  const notify = eventTrigger(simulation as Simulation)
  const scenes = sceneChanges(simulation as Simulation)
  const rules = {
    traits: plan.traits,
    requiredTraits: plan.requiredTraits,
    added(entity: Entity) {
      scenes.adopt(entity)
      simulation.trigger(Events.entityAdded, { entity }, entity)
    },
    removed: (entity: Entity) => simulation.trigger(Events.entityRemoved, { entity }, entity),
  }
  setWorldRules(own, rules)
  const untrack = track(simulation)
  own.parts.set(active, simulation)
  own.plan = plan
  const run = {
    correcting: false,
    invalidate() {
      continuity++
    },
    get continuity() {
      return continuity
    },
    beginTick: store.beginTick,
    /** Drops what the ticks before a new state asked for. */
    forget() {
      store.clear()
      scenes.reset()
    },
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
      store.start()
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
      if (command) {
        for (const { id } of state.players)
          for (const item of inputs[id]?.commands ?? []) {
            if (state.outcome) return
            command(simulation, item, id)
          }
      }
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
        store.start()
        schedule.onStart.run(view, undefined, undefined, simulation, start)

        finish()
      } finally {
        if (status === 'running') status = 'ready'
      }
    },
    restart(start: Start) {
      if (legacy) throw Error(`Start "${plan.id}" again with newState.`)
      if (status !== 'shut down') betweenTicks()
      shutdown()
      setWorldRules(own, rules)
      Reflect.deleteProperty(state, saveRun)
      state = initialState(startingPlayers(start), {} as GameState)
      try {
        run.start(start)
      } catch (error) {
        shutdown()
        throw error
      }
    },
    tick() {
      betweenTicks()
      status = 'running'
      try {
        scenes.hold(() => schedule.onTick.run(view, undefined, undefined, simulation))
        // A finished tween can start a scene, and a scene can start a tween. Both still belong to this tick.
        const advanced = new Set<object>()
        do advanceTweens(simulation as Simulation, advanced)
        while (scenes.apply())
        // Koota's own `entity.add` does not pass through `spawn`.
        const world = existingWorld(own)
        if (world) checkWorldTraits(world)
        state.tick++
        finish()
      } finally {
        if (status === 'running') status = 'ready'
      }
    },
    load(saved: SavedRun<GameState>) {
      betweenTicks()
      const back = loadedState(structuredClone(saved), own)
      if (!back.ok) return back
      scenes.reset()
      store.stop()
      clearInputs(own, true)
      Reflect.deleteProperty(state, saveRun)
      continuity++
      state = back.state as SimulationState<GameState>
      bind()
      store.start()
      return { ok: true as const, state }
    },
    contentChanged(ids: readonly string[]) {
      store.stop(true)
      simulation.trigger(Events.contentReloaded, { ids })
    },
    swap(next: ContentSet) {
      betweenTicks()
      const ids = changedContent(content, next, plan.kinds.values())
      content = next
      run.contentChanged(ids)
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

/** Ends the run if it still goes on, and starts another in the same simulation. The world and the plan stay. */
export function restartSimulation(simulation: Simulation, start: Start): void {
  runOf(simulation).restart(start)
}

export function swapContent(simulation: Simulation, next: ContentSet): readonly string[] {
  return runOf(simulation).swap(next)
}
export function takeEffects<Item>(simulation: Simulation, key: EffectKey<Item>): Item[] {
  return runOf(simulation).take(key)
}
