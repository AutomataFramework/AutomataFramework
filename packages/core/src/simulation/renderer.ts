import { createSimulationHost, type SimulationHost } from '../world/host.ts'
import type { State } from '../world/types.ts'
import { runGroup } from '../schedule/system-groups.ts'
import { methodsOf } from '../engine/keys.ts'
import { planOf } from '../engine/plan.ts'
import { checking } from '../lib/development.ts'
import { stopAll } from '../lib/stop-all.ts'
import type { ContentSet } from '../content-set/snapshot.ts'
import type { EnginePlan, Renderer, RendererKey, RendererOptions, Simulation } from '../engine/types.ts'
import { frozen } from '../numbers/timers.ts'
import { motionHistory } from '../view/motion.ts'
import { sortedJson } from '../lib/hash-json.ts'
import { clamp } from '../numbers/numbers.ts'
import { runOf, type SavedRun } from './run.ts'

const host = Symbol('renderer context')
/**
 * Returns the simulation host associated with a renderer.
 * @param renderer - Renderer for the current view.
 */
export function rendererHost(renderer: Renderer): SimulationHost {
  return renderer.host ?? (renderer as StageRenderer)[host]
}
const frame = Symbol('begin frame')
type StageRenderer = Renderer & {
  [host]: SimulationHost
  [frame](milliseconds: number, progress: number, run: ReturnType<typeof runOf>): void
}

/**
 * Opens a renderer for an engine plan.
 * @param plan - Compiled engine configuration.
 * @param options - Rendering options.
 */
export async function openRenderer(plan: EnginePlan, options: RendererOptions): Promise<Renderer> {
  const { keys, open, own } = planOf(plan)
  const live = new Map<RendererKey<unknown>, unknown>()
  const history = motionHistory()
  let destroyed = false
  let tickProgress = 1
  let milliseconds = 0
  function check() {
    if (destroyed) throw Error(`Renderer "${plan.id}" is destroyed.`)
  }
  /** Newest first, because a later thing may use an earlier one. */
  function each(method: 'shutdown' | 'stop') {
    const entries = [...live].toReversed()
    if (method === 'stop') live.clear()
    stopAll(entries.map((entry) => () => methodsOf(entry[0])[method]?.(entry[1])))
  }
  function destroy() {
    if (destroyed) return
    destroyed = true
    untrack()
    history.clear()
    each('stop')
  }
  const renderer: StageRenderer = {
    ...options,
    [host]: options.host ?? createSimulationHost(),
    plan,
    get tickProgress() {
      return tickProgress
    },
    get milliseconds() {
      return milliseconds
    },
    development: checking,
    previous: history.previous,
    beforeTick(view) {
      if (destroyed) check()
      if (view.plan !== plan) throw Error('Use the same engine plan for rendering and simulation.')
      history.beforeTick(runOf(view as Simulation).view)
      tickProgress = 0
    },
    [frame](time, progress, run) {
      check()
      history.begin(run.view, run.continuity, run.paths.nameOf, run.readStore)
      milliseconds = time
      tickProgress = frozen(run.state) ? 1 : clamp(progress, 0, 1)
      const { feeling } = planOf(plan)
      if (feeling) run.simulation.shared(feeling).prepare(renderer)
    },
    shared<Value>(key: RendererKey<Value>): Value {
      check()
      if (keys.get(key.name) !== key) throw Error(`Register "${key.name}" with engine.shared() before drawing.`)
      if (!live.has(key)) live.set(key, methodsOf(key).create(renderer))
      return live.get(key) as Value
    },
    shutdown() {
      history.clear()
      each('shutdown')
    },
    destroy,
    [Symbol.dispose]: destroy,
  }
  const untrack = own(renderer)
  try {
    for (const openModule of open) {
      // oxlint-disable-next-line no-await-in-loop -- dependencies open their renderer resources first
      await openModule(renderer)
      check()
    }
    return renderer
  } catch (error) {
    renderer.destroy()
    throw error
  }
}

// Physics reuses the encoded world until it changes. Compare that immutable string directly
// so checking each system never copies it into JSON or hashes its bytes.
function drawState(saved: SavedRun<unknown>) {
  const { physics } = saved
  if (physics && typeof physics === 'object' && 'snapshot' in physics && typeof physics.snapshot === 'string') {
    const { snapshot, ...metadata } = physics
    return { snapshot, data: sortedJson({ ...saved, physics: metadata }) }
  }
  return { snapshot: undefined, data: sortedJson(saved) }
}

export function renderFrame(
  simulation: Simulation,
  renderer: Renderer,
  milliseconds: number,
  progress: number,
  legacyDraw = true,
) {
  const run = runOf(simulation)
  const { view, save, own } = run
  if (renderer.plan !== view.plan) throw Error('Use the same engine plan for rendering and simulation.')
  const stage = renderer as StageRenderer
  const {
    schedule: { onPrepare, onDraw },
    game,
  } = planOf(renderer.plan)
  const before = checking ? drawState(save()) : undefined
  function unchanged(name: string) {
    const after = drawState(save())
    if (after.snapshot !== before?.snapshot || after.data !== before?.data)
      throw Error(`"${name}" changed the simulation while drawing. Move the change to onTick.`)
  }

  run.preparing = renderer
  try {
    run.drawing((current) => {
      // A paused game with new content has no tick before this one to come from.
      stage[frame](milliseconds, run.state.outcome || !current ? 1 : progress, run)
      onPrepare.run(view, checking ? unchanged : undefined, own.timing, view, renderer)
      onDraw.run(view, checking ? unchanged : undefined, own.timing, renderer)
    })
    if (legacyDraw && game.systems?.draw)
      runGroup(game.systems, 'draw', simulation.state as State<unknown>, own.seen, simulation)
  } finally {
    run.preparing = undefined
  }
  run.flush()
}

/**
 * Draws a paused simulation with other content, once, and each later frame shows it too. The simulation is not
 * touched: its tick, its saved state and its entities stay as they are. Its next tick begins with one swap to the last
 * content given here. When the drawing fails, the content of before stays.
 * @param renderer - Renderer displaying the paused run.
 * @param simulation - Paused simulation.
 * @param next - Replacement content.
 */
export function swapPaused(renderer: Renderer, simulation: Simulation, next: ContentSet): void {
  runOf(simulation).show(next, () => renderFrame(simulation, renderer, renderer.milliseconds, 1))
}
