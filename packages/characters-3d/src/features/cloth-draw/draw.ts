import { figureCloth3D, type DrawList3D } from '@automataframework/3d'
import { secondaryMotion3D } from '../secondary/secondary.ts'

export { clothGLSL3D, clothWGSL3D } from '@automataframework/3d'
export function clothDraw3D(tick: () => number, wind: (tick: number) => number = () => 0) {
  type Actor = ReturnType<typeof secondaryMotion3D> & { generation: number; revision: number; tick: number }
  const actors = new WeakMap<object, Map<number, Actor>>()
  let generation = 0
  function cloth({ geometry, joints, uniforms }: DrawList3D['solid']['draws'][number]) {
    const source = figureCloth3D(geometry)
    if (!source?.particles.length || !joints) return
    const instances = actors.get(source.particles) ?? new Map<number, Actor>()
    actors.set(source.particles, instances)
    const owner = uniforms[35]!
    let actor = instances.get(owner)
    if (!actor) {
      actor = { ...secondaryMotion3D(source), generation, revision: 0, tick: NaN }
      instances.set(owner, actor)
    }
    if (actor.generation !== generation) {
      actor.reset()
      actor.tick = NaN
      actor.generation = generation
    }
    const now = tick()
    if (actor.tick !== now) {
      actor.step(joints, now, wind(now))
      actor.tick = now
      actor.revision++
    }
    return { attributes: source.attributes, offsets: actor.offsets, revision: actor.revision }
  }
  return {
    cloth,
    reset() {
      generation++
    },
  }
}
