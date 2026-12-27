import type { Entity } from 'koota'
import { checking, mode } from '../lib/development.ts'
import { stopAll } from '../lib/stop-all.ts'
import { sceneChanges } from '../scenes/scenes.ts'
import { advanceTweens } from '../tweens/tweens.ts'
import { contentSet, loadedIn } from '../content/load-game-content.ts'
import { Events } from '../engine/keys.ts'
import { eventTrigger } from '../events/observers.ts'
import { planOf } from '../engine/plan.ts'
import { forgetChanges } from '../schedule/changes.ts'
import type {
  Renderer,
  EnginePlan,
  Simulation,
  SimulationView,
  SimulationState,
  EffectKey,
  SharedKey,
} from '../engine/types.ts'
import type { ContentKind } from '../kinds/kind.ts'
import type { ContentSet } from '../content-set/snapshot.ts'
import { changedContent, swapContent as publishSnapshot, type Snapshot } from '../content-set/snapshot.ts'
import {
  type SimulationHost,
  type Inputs,
  clearInputs,
  createSimulationHost,
  emptyHost,
  forgetRun,
  bindHost,
  setWorldRules,
  type InsideHost,
} from '../world/host.ts'
import { checkGiven } from '../world/traits.ts'
import type { Entities } from '../snapshot/snapshot.ts'
import type { Start } from '../world/types.ts'
import { inputFrame, startingPlayers, setInputs, runInputCommands } from '../input-frame/input.ts'
import { loadedState, savedState } from '../tweens/saved.ts'
import { resources } from '../shared/shared.ts'
import { validateData } from '../lib/validate.ts'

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
/**
 * Looks up the simulation currently active on a host.
 * @param own - Host to inspect.
 */
export function simulationOf(own: SimulationHost): Simulation | undefined {
  return own.parts.get(active) as Simulation | undefined
}

const control = Symbol('simulation')
export const saveRun = Symbol('save simulation')
export type SavedRun<GameState> = SimulationState<GameState> & { entities?: Entities }

export function runOf<GameState>(simulation: Simulation<GameState>) {
  return (simulation as ReturnType<typeof makeRun<GameState>>)[control]
}

type Status = 'ready' | 'running' | 'shut down' | 'destroyed'
type Live = {
  readonly [control]: {
    readonly own: SimulationHost
    readonly state: SimulationState
    readonly status: Status
    check(): void
  }
}
/**
 * Every system reads through these. V8 keeps an object whose getter no other object has as a slow dictionary, so all
 * simulations share one set of getters.
 */
const readers = Object.freeze({
  state: {
    get(this: Live) {
      const run = this[control]
      if (run.status !== 'running' && run.status !== 'ready') run.check()
      return run.state
    },
    enumerable: true,
  },
  game: {
    get(this: Live) {
      const run = this[control]
      if (run.status !== 'running' && run.status !== 'ready') run.check()
      return run.state.game
    },
    enumerable: true,
  },
})
const entities = Object.freeze({
  get(this: Live) {
    const run = this[control]
    run.check()
    return run.own.world
  },
  enumerable: true,
})

export function makeRun<GameState>(
  plan: EnginePlan,
  content: ContentSet,
  initial: SimulationState<GameState>,
  legacy?: SimulationHost,
) {
  const own = legacy ?? createSimulationHost()
  const details = planOf(plan)
  const { schedule, feeling, own: track } = details
  const fields = own as InsideHost
  // Only a scene from the plan can start, so without any there is nothing to hold.
  const hasScenes = plan.scenes.size > 0
  /**
   * The options of the last run, in a copy that nobody else can change, and whether it is still at its start: no tick
   * has run and no save was loaded.
   */
  let begun: Start | undefined
  let atStart = false
  /** What a paused game shows. The simulation gets it with its next tick. */
  let waiting: ContentSet | undefined
  let drawingPreview = false
  function check() {
    if (run.status === 'destroyed') throw Error(`Simulation "${plan.id}" is destroyed.`)
    if (run.status === 'shut down')
      throw Error(`Simulation "${plan.id}" is shut down. Start it again with restartSimulation.`)
  }
  function betweenTicks() {
    check()
    if (run.status === 'running') throw Error('Change the simulation only between ticks.')
  }
  function save(): SavedRun<GameState> {
    check()
    const { state } = run
    store.save(state)
    return savedState({ ...state, game: store.savedGame(state.game) }, own)
  }
  function bind() {
    const { state } = run
    bindHost(state, own)
    if (!legacy || planOf(plan).game.shared?.length)
      Object.defineProperty(state, saveRun, { value: save, configurable: true })
  }
  function finish() {
    const { state } = run
    store.save(state)
    if (checking && (mode === 'test' || state.tick % 60 === 0))
      validateData({ ...state, game: store.savedGame(state.game) }, 'state')
  }
  function shutdown() {
    if (run.status === 'shut down' || run.status === 'destroyed') return
    run.status = 'shut down'
    stopAll([scenes.reset, store.stop, () => emptyHost(own)])
  }
  function destroy() {
    if (run.status === 'destroyed') return
    untrack()
    try {
      stopAll([shutdown, own.destroy])
    } finally {
      run.status = 'destroyed'
    }
  }
  const reading = {
    plan,
    input: inputFrame(own),
    content<Value>(kind: ContentKind<Value> | string, id: string) {
      check()
      return (legacy && !drawingPreview ? contentSet(own) : content).get<Value>(
        typeof kind === 'string' ? { name: kind } : kind,
        id,
      )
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
  const simulation = {
    ...reading,
    spawn(...traits) {
      check()
      checkGiven(traits, plan.traits)
      return own.world.spawn(...traits)
    },
    trigger(event, payload, target) {
      check()
      if (event === Events.teleported || event === Events.contentReloaded) run.continuity++
      observe(() => notify(event, payload, target))
    },
    emit(key, item) {
      check()
      store.emit(key, item)
    },
    shutdown,
    destroy,
    [Symbol.dispose]: destroy,
  } as Simulation<GameState>
  let observing = 0
  function observe(action: () => void) {
    observing++
    try {
      action()
    } finally {
      observing--
    }
  }
  const inTick = (): boolean => run.status === 'running' || observing > 0
  const store = resources(simulation, () => inTick() || !!run.preparing)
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
  /** A finished tween can start a scene, and a scene can start a tween. Both still belong to this tick. */
  function settle() {
    const advanced = new Set<object>()
    do advanceTweens(simulation as Simulation, advanced)
    while (scenes.apply())
  }
  const run = {
    state: initial,
    status: 'ready' as Status,
    inTick,
    observe,
    /** Goes up when what the last frame showed no longer leads to this state. */
    continuity: 0,
    correcting: false,
    preparing: undefined as Renderer | undefined,
    paths: store.paths,
    byName: store.byName,
    get contentSet() {
      return legacy ? (loadedIn(own)?.current ?? content) : content
    },
    contentIds: (kind: ContentKind) => (legacy ? (loadedIn(own)?.current ?? content) : content).ids(kind),
    readStore: (name: string) => store.byName(name)?.get(),
    flush: store.flush,
    check,
    invalidate() {
      run.continuity++
    },
    effects: store.pending,
    clearEffects: store.clear,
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
    savedGame: (): GameState => store.savedGame(run.state.game),
    saveShared: store.save,
    restoreShared(next: SimulationState<GameState>) {
      const preserved = run.correcting ? feeling : undefined
      store.stop(false, true, preserved)
      run.state = next
      bind()
      store.start()
      if (preserved) simulation.shared(preserved).rewind()
    },
    detach() {
      untrack()
      store.stop()
    },
    view: reading as unknown as SimulationView<GameState>,
    readInputs(inputs: Inputs) {
      betweenTicks()
      if (store.pending.size) store.beginTick()
      const { holds, command } = planOf(plan).game
      const held: boolean[] = []
      if (holds) for (const { id } of run.state.players) held[id] = holds(run.view, id)
      if (!setInputs(run.state, own, inputs, holds ? held : undefined)) return false
      if (command || own.frozenCommands.length || own.now.some((input) => input?.commands?.length))
        observe(() =>
          runInputCommands(run.state, own, command && ((item, player) => command(simulation, item, player))),
        )
      return true
    },
    save,
    start(start: Start) {
      begun = structuredClone(start)
      atStart = true
      run.continuity++
      bind()
      run.status = 'running'
      try {
        store.start()
        if (feeling) simulation.shared(feeling)
        const options = structuredClone(start)
        if (options.owned) Object.freeze(options.owned)
        schedule.onStart.run(run.view, undefined, undefined, simulation, options)
        if (!legacy) finish()
      } finally {
        if (run.status === 'running') run.status = 'ready'
      }
    },
    restart(start: Start) {
      if (legacy && !checking) throw Error(`Start "${plan.id}" again with newState.`)
      if (run.status !== 'shut down') betweenTicks()
      shutdown()
      forgetRun(own)
      forgetChanges(own)
      setWorldRules(own, rules)
      if (waiting) content = waiting
      waiting = undefined
      Reflect.deleteProperty(run.state, saveRun)
      const fresh = initialState(startingPlayers(start), {} as GameState)
      if (legacy) {
        for (const key of Object.keys(run.state)) Reflect.deleteProperty(run.state, key)
        Object.assign(run.state, fresh)
      } else run.state = fresh
      try {
        run.start(start)
      } catch (error) {
        shutdown()
        throw error
      }
    },
    tick() {
      if (run.status !== 'ready') betweenTicks()
      run.status = 'running'
      atStart = false
      let ran = false
      if (hasScenes) scenes.beginHold()
      try {
        if (checking) details.ticking++
        schedule.onTick.run(run.view, undefined, undefined, simulation)
        ran = true
        const changed = hasScenes && scenes.endHold()
        if (run.status !== 'running') check() // A system ended this run.
        if (changed || run.state.tweens) settle()
        // Koota's own `entity.add` does not pass through `spawn`.
        fields.checkTraits?.()
        if (feeling) simulation.shared(feeling).finish()
        run.state.tick++
        if (!legacy) finish()
      } finally {
        if (checking) details.ticking--
        if (!ran) scenes.dropHeld()
        if (run.status === 'running') run.status = 'ready'
      }
    },
    load(saved: SavedRun<GameState>, files?: ContentSet) {
      betweenTicks()
      const back = loadedState(structuredClone(saved), own)
      if (!back.ok) return back
      atStart = false
      scenes.reset()
      store.stop(false, true)
      clearInputs(own, true)
      if (files) {
        content = files
        const live = legacy && checking && loadedIn(own)
        if (live) publishSnapshot(live, files as Snapshot)
      }
      Reflect.deleteProperty(run.state, saveRun)
      run.continuity++
      if (legacy) {
        // The shell still owns the state object it passed into this run.
        for (const key of Object.keys(run.state)) Reflect.deleteProperty(run.state, key)
        Object.assign(run.state, back.state)
      } else run.state = back.state as SimulationState<GameState>
      bind()
      store.start()
      return { ok: true as const, state: run.state }
    },
    contentChanged(ids: readonly string[]) {
      store.stop(true)
      simulation.trigger(Events.contentReloaded, { ids })
    },
    swap(next: ContentSet) {
      betweenTicks()
      waiting = undefined
      const ids = changedContent(content, next, plan.kinds.values())
      content = next
      const live = legacy && checking && loadedIn(own)
      if (live) publishSnapshot(live, next as Snapshot)
      // At the start there is nothing to keep, so the same run begins again from the new files.
      if (atStart && ids.length && !legacy) run.restart(begun!)
      else run.contentChanged(ids)
      return ids
    },
    /**
     * Shows `next` in the frame that `draw` makes and in every later one. The simulation keeps the content that it has.
     * When `draw` fails, the next frame and the next tick use what was shown before.
     */
    show(next: ContentSet, draw: () => void) {
      betweenTicks()
      if (legacy && !checking) throw Error(`Give new content for "${plan.id}" to its host with replaceContent.`)
      const before = waiting
      let drawn = false
      store.stopPaused()
      waiting = next.hash === content.hash ? undefined : next
      try {
        draw()
        drawn = true
      } finally {
        if (!drawn) {
          waiting = before
          store.stopPaused()
        }
      }
    },
    /** Any number of edits made in a pause is one swap, to the last of them. */
    takeShown() {
      if (waiting) run.swap(waiting)
    },
    /** Runs `draw` with the content that a frame shows. `draw` hears whether the simulation has it too. */
    drawing(draw: (current: boolean) => void) {
      if (!waiting) return draw(true)
      const kept = content
      content = waiting
      drawingPreview = true
      try {
        store.withPausedCaches(() => draw(false))
      } finally {
        drawingPreview = false
        content = kept
      }
    },
    stop() {
      run.restart(begun!)
    },
    take<Item>(key: EffectKey<Item>) {
      betweenTicks()
      return store.take(key)
    },
  }
  const live = { ...readers, [control]: { value: run } }
  Object.freeze(Object.defineProperties(reading, live))
  return Object.defineProperties(simulation, { ...live, entities }) as Simulation<GameState> & { [control]: typeof run }
}

/**
 * Initialises a simulation from an engine plan and content.
 * @param plan - Compiled engine configuration.
 * @param content - Loaded game resources.
 * @param given - Starting run settings.
 * @param context - Optional runtime state and services.
 */
export function createSimulation<GameState = unknown>(
  plan: EnginePlan,
  content: ContentSet,
  given: Start,
  context?: { state: SimulationState<GameState>; own: SimulationHost },
): Simulation<GameState> {
  const start = startingPlayers(given)
  const simulation = makeRun(plan, content, context?.state ?? initialState(start, {} as GameState), context?.own)
  try {
    runOf(simulation).start(start)
    return simulation
  } catch (error) {
    if (context) runOf(simulation).detach()
    else simulation.destroy()
    throw error
  }
}

/**
 * For HUD paths such as game.yard.reached. A plain shared thing has no store.
 * @param simulation - Simulation holding the store.
 * @param name - Game store name.
 */
export function gameStore(simulation: Simulation | SimulationView, name: string) {
  return runOf(simulation as Simulation).byName(name)
}

/**
 * Ends the run if it still goes on, and starts another in the same simulation. The world and the plan stay.
 * @param simulation - Simulation to restart.
 * @param start - New starting settings.
 */
export function restartSimulation(simulation: Simulation, start: Start): void {
  runOf(simulation).restart(start)
}

/**
 * What Stop does in an editor: ends the run and goes to tick 0 of a new one, with the seed and the options of the last
 * run. It reads the content as it is now, with every edit made since that run began.
 * @param simulation - Simulation to shut down.
 */
export function stopSimulation(simulation: Simulation): void {
  runOf(simulation).stop()
}

/**
 * Gives the simulation new content between two ticks. Before the first tick, its run begins again from that content.
 * @param simulation - Simulation receiving the content.
 * @param next - Replacement resources.
 */
export function swapContent(simulation: Simulation, next: ContentSet): readonly string[] {
  return runOf(simulation).swap(next)
}
/** Read and remove the requests emitted since the previous read.
 * @param simulation - Running game or its view during frame preparation.
 * @param key - Effect queue to drain.
 * @example `takeEffects(view, switchLook)`
 */
export function takeEffects<Item>(simulation: Simulation | SimulationView, key: EffectKey<Item>): Item[] {
  return runOf(simulation as Simulation).take(key)
}
/**
 * Lists content IDs of a particular kind.
 * @param simulation - Simulation supplying content.
 * @param kind - Resource kind to list.
 */
export function contentIds(simulation: Simulation, kind: ContentKind) {
  return runOf(simulation).contentIds(kind)
}
