import { figureCloth3D, type DrawList3D } from '@automataframework/3d'
import { cloth3D } from '../cloth/cloth.ts'

export { clothGLSL3D, clothWGSL3D } from '@automataframework/3d'
export function clothDraw3D(tick: () => number, wind: (tick: number) => number = () => 0) {
  type Actor = ReturnType<typeof cloth3D> & { attributes: Float32Array; generation: number }
  const actors = new WeakMap<object, Map<number, Actor>>()
  let generation = 0
  function cloth({ geometry, joints, uniforms }: DrawList3D['solid']['draws'][number]) {
    const source = figureCloth3D(geometry)
    if (!source?.particles.length || !joints) return
    const instances = actors.get(geometry) ?? new Map<number, Actor>()
    actors.set(geometry, instances)
    const owner = uniforms[35]!
    let actor = instances.get(owner)
    if (!actor) {
      actor = { ...cloth3D(source), attributes: source.attributes, generation }
      instances.set(owner, actor)
    }
    if (actor.generation !== generation) {
      actor.reset()
      actor.generation = generation
    }
    const now = tick()
    actor.step(joints, now, wind(now))
    return actor
  }
  return {
    cloth,
    reset() {
      generation++
    },
  }
}
