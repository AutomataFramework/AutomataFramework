import { type Entity, type Simulation, type Vector2D, gameTick, popup, position2D } from '@automataframework/core'
import { insideLoop, middleOf } from './thread.ts'
import { Moments, closing, ember, fullLight, glade, night, rising, shade } from './things.ts'

const longestThread = 620
/** A catch of this many or more feeds the wick. */
const feast = 3

/** Every shade in one loop multiplies the others: three at once are worth nine times one. */
export const pointsFor = (count: number) => count * count * 10

/** Takes everything inside the loop, unless the wick is inside too: its flame burns the thread. */
export function finishLoop(simulation: Simulation, flyer: Entity, loop: Vector2D[]) {
  const own = flyer.get(ember)!
  const middle = middleOf(loop)
  const born = gameTick(simulation)
  const { player } = own
  if (insideLoop(loop, glade.middle)) {
    flyer.set(ember, { ...own, thread: [] })
    simulation.spawn(closing({ born, loop, middle, caught: [], burned: true }))
    simulation.trigger(Moments.burned, { position2D: glade.middle, player })
    popup(simulation, 'wickBurns', { player })
    return
  }
  const taken = [...simulation.query(shade, position2D)].filter((entity) => insideLoop(loop, entity.get(position2D)!))
  const caught = taken.map((entity) => ({ ...entity.get(position2D)!, kind: entity.get(shade)!.kind }))
  for (const entity of taken) entity.destroy()
  simulation.spawn(closing({ born, loop, middle, caught, burned: false }))
  const fireflies = caught.filter(({ kind }) => kind === 'firefly').length
  const count = caught.length - fireflies
  if (!caught.length) return simulation.trigger(Moments.empty, { position2D: middle, player })

  const store = simulation.shared(night)
  const { light, score, caught: before, bestLoop } = store.get()
  const points = pointsFor(count) + fireflies * 50
  store.setKey('score', score + points)
  store.setKey('caught', before + count)
  store.setKey('bestLoop', Math.max(bestLoop, count))
  store.setKey('light', Math.min(fullLight, light + fireflies * 12 + (count >= feast ? count * 2 : 0)))
  flyer.set(ember, { ...own, length: Math.min(longestThread, own.length + count * 6 + fireflies * 40) })
  simulation.spawn(rising({ born, points, count }), position2D(middle))
  if (count) simulation.trigger(Moments.caught, { position2D: middle, strength: Math.min(1, count / 6), player })
  if (fireflies) simulation.trigger(Moments.firefly, { position2D: middle, player })
}
