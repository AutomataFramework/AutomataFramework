import {
  effect,
  group,
  hostOf,
  rendererShared,
  takeEffects,
  type AtomStore,
  type Emitter,
  type Engine,
  type QualityLevel,
  type Renderer,
  type SharedKey,
  type SimulationView,
} from '@automataframework/core'
import { updateFigure } from '@automataframework/3d/scene'
import { looseBody, type Chunk, type Pose } from './bodies.ts'

export const chunks = effect<Chunk>('worlds:chunks')
const limits = { low: 8, medium: 16, high: 32, ultra: 64 }
type Physics = {
  secondsPerStep: number
  sync(): void
  step(): void
  stop(): void
  spawn(id: string, position: Pose['position3D'], rotation: Pose['rotation3D'], radius: number): void
  pose(id: string): Pose
  remove(id: string): void
}
type Factory = () => Physics
const presentation = Symbol.for('@automataframework/physics/presentation')

export function looseWorld(create: Factory) {
  const physics = create()
  const bodies = new Map<string, ReturnType<typeof looseBody>>()
  let serial = 0
  let previous: number | undefined
  let remainder = 0
  function trim(limit: number) {
    while (bodies.size > limit) {
      const id = bodies.keys().next().value!
      physics.remove(id)
      bodies.delete(id)
    }
  }
  return {
    create,
    bodies,
    pose: physics.pose,
    stop: physics.stop,
    frame(time: number, quality: QualityLevel) {
      physics.sync()
      trim(limits[quality])
      const elapsed = Math.max(0, time - (previous ?? time))
      previous = time
      const steps = remainder + elapsed / (1000 * physics.secondsPerStep)
      const whole = Math.floor(steps + 1e-9)
      remainder = steps - whole
      for (let index = 0; index < Math.min(whole, 4); index++) physics.step()
    },
    spawn(chunk: Chunk, time: number, quality: QualityLevel, file?: Emitter) {
      trim(limits[quality] - 1)
      const id = String(++serial)
      physics.spawn(id, chunk.position3D, chunk.rotation3D, chunk.radius ?? 0.1)
      bodies.set(id, looseBody(chunk, time, file))
      return id
    },
    draw(renderer: Renderer) {
      for (const [id, body] of bodies) body.draw(renderer, physics.pose(id), 65535 - ((Number(id) - 1) % limits.ultra))
    },
  }
}

type Fact = { figure: string; region: string; index: number }
function frameState(renderer: Renderer) {
  let world: ReturnType<typeof looseWorld> | undefined
  let previous: readonly Fact[] | undefined
  const masks = new Map<string, Uint32Array>()
  function clear() {
    for (const id of masks.keys()) updateFigure(renderer, id, { part: 'all', mask: {} })
    masks.clear()
  }
  return {
    get world() {
      return world
    },
    masks(facts: readonly Fact[]) {
      if (previous === facts) return
      previous = facts
      clear()
      for (const { figure, index } of facts) {
        const regions = masks.get(figure) ?? new Uint32Array(8).fill(0xffffffff)
        regions[index >>> 5] = regions[index >>> 5]! & ~(1 << (index & 31))
        masks.set(figure, regions)
      }
      for (const [id, regions] of masks) updateFigure(renderer, id, { part: 'all', mask: { regions } })
    },
    prepare(view: SimulationView) {
      const create = hostOf(view.state).parts.get(presentation) as Factory | undefined
      if (world?.create !== create) {
        world?.stop()
        world = create && looseWorld(create)
      }
      const { milliseconds, quality = 'medium' } = renderer
      world?.frame(milliseconds, quality)
      for (const chunk of takeEffects(view, chunks))
        world?.spawn(
          chunk,
          milliseconds,
          quality,
          chunk.emitter ? view.content<Emitter>('emitter', chunk.emitter) : undefined,
        )
      if (view.plan.moduleNames.includes('3d')) world?.draw(renderer)
    },
    stop() {
      clear()
      previous = undefined
      world?.stop()
      world = undefined
    },
  }
}
export const loose = rendererShared('worlds:loose', {
  create: frameState,
  shutdown: (state) => state.stop(),
  stop: (state) => state.stop(),
})
export function installPresentation(engine: Engine, gone: SharedKey<AtomStore<Fact[]>>) {
  engine.shared(chunks, loose).systems({
    onPrepare: [
      group('detached regions', [(view, renderer) => renderer.shared(loose).masks(view.shared(gone).get())], {
        before: ['*'],
      }),
      (view, renderer) => {
        renderer.shared(loose).prepare(view)
      },
    ],
  })
}
