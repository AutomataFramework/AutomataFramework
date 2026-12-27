import { figureCloth, type DrawList } from '@automataframework/3d'
import { simulateCloth } from './secondary.ts'

/**
 * Creates a draw handler that advances secondary motion by tick.
 * @param tick - Reads the current tick.
 * @param wind - Returns wind at a given tick.
 */
export function clothDraw(tick: () => number, wind: (tick: number) => number = () => 0) {
  type Actor = ReturnType<typeof simulateCloth> & { generation: number; revision: number; tick: number }
  const actors = new WeakMap<object, Map<number, Actor>>()
  let generation = 0
  function cloth({ geometry, joints, uniforms }: DrawList['solid']['draws'][number]) {
    const source = figureCloth(geometry)
    if (!source?.particles.length || !joints) return
    const instances = actors.get(source.particles) ?? new Map<number, Actor>()
    actors.set(source.particles, instances)
    const owner = uniforms[35]!
    let actor = instances.get(owner)
    if (!actor) {
      actor = { ...simulateCloth(source), generation, revision: 0, tick: NaN }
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
