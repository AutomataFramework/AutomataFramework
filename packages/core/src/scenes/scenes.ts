import { gameTick } from '../numbers/timers.ts'
import type { Entity } from 'koota'
import { Events } from '../engine/keys.ts'
import type { Json, Simulation } from '../engine/types.ts'
import { validateData } from '../lib/validate.ts'
import { closeName } from '../kinds/close-names.ts'
import { synchronous } from '../schedule/system-groups.ts'
import { inScene, runningScene } from '../world/traits.ts'
import { entitiesOf } from '../snapshot/snapshot.ts'
import { quietly } from '../world/world.ts'

type Change =
  | { type: 'start'; id: string; scene: string; data?: Json }
  | { type: 'stop'; id: string }
  | { type: 'pause'; id: string; paused: boolean }

const control = Symbol('scene changes')
const controlOf = (simulation: Simulation) =>
  (simulation as Simulation & { [control]: ReturnType<typeof sceneChanges> })[control]

/**
 * Holds the changes asked for while the systems of a tick run, so that they all see the same scenes. Outside of that,
 * such as in a command, a change happens at once: a command may run early while the game is paused, and must then do
 * the same as in the tick that records it.
 */
export function sceneChanges(simulation: Simulation) {
  const waiting: Change[] = []
  const roots = new Map<string, Entity>()
  let held = false
  let applying = false
  let working: string | undefined

  function definitionOf(name: string) {
    const { scenes } = simulation.plan
    const found = scenes.get(name)
    if (found) return found
    const close = closeName(name, [...scenes.keys()])
    throw Error(
      `No scene is called "${name}". ${close ? `Did you mean "${close}"?` : 'Add it to `scenes` in `defineGame`.'}`,
    )
  }

  /** What an entity made during `work` belongs to. */
  function within(id: string, name: string, work: () => unknown) {
    const before = working
    working = id
    try {
      synchronous(work(), name)
    } finally {
      working = before
    }
  }

  function rootOf(id: string): Entity | undefined {
    const known = roots.get(id)
    // A load makes every entity again, so an old number may now be another entity.
    if (known?.isAlive() && known.get(runningScene)?.id === id) return known
    return simulation.query(runningScene).find((entity) => entity.get(runningScene)?.id === id)
  }

  function adopt(entity: Entity) {
    if (working === undefined || entity.targetFor(inScene) !== undefined) return
    const id = working
    let root = rootOf(id)
    if (root === undefined) quietly(simulation.entities, () => (root = simulation.entities.spawn(runningScene({ id }))))
    roots.set(id, root!)
    entity.add(inScene(root!))
  }

  function removeEntities(id: string) {
    const root = rootOf(id)
    roots.delete(id)
    if (root === undefined) return
    // A query keeps another order after a load. This one is the order of a save.
    const made = entitiesOf(simulation.entities).filter((entity) => entity.has(inScene(root)))
    // An observer of a removal may already have removed another one.
    for (const entity of made) if (entity.isAlive()) entity.destroy()
    quietly(simulation.entities, () => root.destroy())
  }

  function start({ id, scene, data }: Extract<Change, { type: 'start' }>) {
    const { state } = simulation
    const definition = definitionOf(scene)
    const added = { id, scene, since: gameTick(state), paused: false, ...(data !== undefined && { data }) }
    ;(state.scenes ??= []).push(added)
    within(id, scene, () => definition.start?.(simulation, data))
    simulation.trigger(Events.sceneStarted, { id, scene })
  }

  function stop(id: string) {
    const { state } = simulation
    const running = state.scenes?.find((item) => item.id === id)
    if (!running) return
    const { scene } = running
    within(id, scene, () => definitionOf(scene).stop?.(simulation))
    removeEntities(id)
    const left = state.scenes?.filter((item) => item !== running)
    if (left?.length) state.scenes = left
    else delete state.scenes
    simulation.trigger(Events.sceneStopped, { id, scene })
  }

  /** True when there was something to change. A scene that starts or stops may ask for more. */
  function apply() {
    if (applying || !waiting.length) return false
    applying = true
    try {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        const { id } = next
        if (next.type === 'start') start(next)
        else if (next.type === 'stop') stop(id)
        else {
          const scene = simulation.state.scenes?.find((item) => item.id === id)
          if (scene) scene.paused = next.paused
        }
      }
    } finally {
      applying = false
      waiting.length = 0
    }
    return true
  }

  const changes = {
    definitionOf,
    within,
    adopt,
    apply,
    /** The run ended or a save took its place, so nothing that was asked for or found before still counts. */
    reset() {
      waiting.length = 0
      roots.clear()
    },
    /** The ids that will be running once the waiting changes are made. */
    ids() {
      const ids = new Set(simulation.state.scenes?.map(({ id }) => id))
      for (const { type, id } of waiting) {
        if (type === 'start') ids.add(id)
        if (type === 'stop') ids.delete(id)
      }
      return ids
    },
    ask(change: Change) {
      waiting.push(change)
      if (!held) apply()
    },
    /** While the systems of a tick run, their changes wait for `apply`. */
    beginHold() {
      held = true
    },
    /** True when there are changes to apply. */
    endHold() {
      held = false
      return waiting.length > 0
    },
    /** A tick that failed leaves nothing for the next one to apply. */
    dropHeld() {
      held = false
      waiting.length = 0
    },
  }
  Object.defineProperty(simulation, control, { value: changes })
  return changes
}

function freeId(scene: string, ids: ReadonlySet<string>) {
  let id = scene
  for (let count = 2; ids.has(id); count++) id = `${scene}-${count}`
  return id
}

/** Start another scene and return its instance id, deferring a system's request until the tick ends.
 * @param simulation - Running game.
 * @param scene - Scene name registered in defineGame.
 * @param options - Initial data and optional unique id, otherwise the scene name with a suffix when needed.
 * @example `startScene(simulation, 'yard')`
 */
export function startScene(
  simulation: Simulation,
  scene: string,
  { id: wanted, data }: { id?: string; data?: Json } = {},
): string {
  const changes = controlOf(simulation)
  const ids = changes.ids() // Reads the state first, so a destroyed simulation says so before anything else.
  changes.definitionOf(scene)
  if (wanted !== undefined && ids.has(wanted))
    throw Error(`A scene with the id "${wanted}" already runs. Stop it first, or leave out \`id\`.`)
  const id = wanted ?? freeId(scene, ids)
  validateData(data, 'data')
  changes.ask({ type: 'start', id, scene, ...(data !== undefined && { data: structuredClone(data) }) })
  return id
}

/** Stop a running scene and remove the entities it created.
 * @param simulation - Running game.
 * @param id - Instance id from startScene, ignored if already stopped.
 * @example `stopScene(simulation, sceneId)`
 */
export function stopScene(simulation: Simulation, id: string): void {
  const changes = controlOf(simulation)
  if (changes.ids().has(id)) changes.ask({ type: 'stop', id })
}

/**
 * A paused scene keeps its entities, and its `update` does not run.
 * @param simulation - Simulation that owns the state.
 * @param id - Scene identifier.
 * @param paused - Whether to suspend the scene.
 */
export function pauseScene(simulation: Simulation, id: string, paused: boolean): void {
  const changes = controlOf(simulation)
  const ids = changes.ids()
  if (!ids.has(id)) throw Error(`No scene with the id "${id}" runs. These do: ${[...ids].join(', ') || 'none'}.`)
  changes.ask({ type: 'pause', id, paused })
}

/** The system that runs each scene, in the order they started. */
export function updateScenes(simulation: Simulation): void {
  const { definitionOf, within } = controlOf(simulation)
  for (const scene of simulation.state.scenes ?? []) {
    if (scene.paused) continue
    const definition = definitionOf(scene.scene)
    if (definition.update) within(scene.id, scene.scene, () => definition.update!(simulation, scene))
  }
}
