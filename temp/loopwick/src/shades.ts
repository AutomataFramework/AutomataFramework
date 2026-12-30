import {
  type Simulation,
  type Vector2D,
  cosine,
  sine,
  angleOf,
  distance2D,
  gameTick,
  normalize2D,
  position2D,
} from '@automataframework/core'
import { Moments, ember, glade, night, shade } from './things.ts'

const biteSize = 6
const wickSize = 15
const touchSize = 9
const hurtTicks = 42
const cutSize = 6
const cutRest = 70
const snipperSight = 120

/** The nearest point of any thread, for a snipper to run at. */
function nearestThread(simulation: Simulation, from: Vector2D) {
  let best: { point: Vector2D; distance: number } | undefined
  for (const entity of simulation.query(ember)) {
    for (const point of entity.get(ember)!.thread) {
      const distance = distance2D(point, from)
      if (distance < (best?.distance ?? snipperSight)) best = { point, distance }
    }
  }
  return best?.point
}

/** Fireflies circle the edge. Shades sway toward the wick, and snippers turn aside for a thread. */
export function moveShades(simulation: Simulation) {
  const store = simulation.shared(night)
  if (store.get().ending) return
  const now = gameTick(simulation)
  for (const entity of simulation.query(shade, position2D)) {
    const own = entity.get(shade)!
    const at = entity.get(position2D)!
    if (own.kind === 'firefly') {
      if (now >= own.leavesAt) {
        entity.destroy()
        continue
      }
      const angle = angleOf(at.y - glade.middle.y, at.x - glade.middle.x) + own.speed / 100
      const reach = 112 + sine(now / 38 + own.phase) * 26
      entity.set(position2D, { x: glade.middle.x + cosine(angle) * reach, y: glade.middle.y + sine(angle) * reach })
      continue
    }
    if (now < own.waitUntil) continue
    const goal = (own.kind === 'snipper' && nearestThread(simulation, at)) || glade.middle
    const way = normalize2D({ x: goal.x - at.x, y: goal.y - at.y })
    const sway = sine(now / 24 + own.phase) * 0.45
    const next = { x: at.x + (way.x - way.y * sway) * own.speed, y: at.y + (way.y + way.x * sway) * own.speed }
    entity.set(position2D, next)
    if (distance2D(next, glade.middle) > wickSize) continue
    entity.destroy()
    store.setKey('light', Math.max(0, store.get().light - biteSize))
    simulation.trigger(Moments.bitten, { position2D: glade.middle, direction2D: way })
  }
}

/** Flying into a shade snaps the whole thread. A dash slips past. */
export function touchShades(simulation: Simulation) {
  if (simulation.shared(night).get().ending) return
  const now = gameTick(simulation)
  for (const flyer of simulation.query(ember, position2D)) {
    const own = flyer.get(ember)!
    if (now < own.hurtUntil + 30 || now < own.dashUntil) continue
    const at = flyer.get(position2D)!
    const near = [...simulation.query(shade, position2D)].some(
      (entity) => entity.get(shade)!.kind !== 'firefly' && distance2D(entity.get(position2D)!, at) < touchSize,
    )
    if (!near) continue
    flyer.set(ember, { ...own, thread: [], hurtUntil: now + hurtTicks })
    simulation.trigger(Moments.snapped, { position2D: at, target: flyer, player: own.player })
  }
}

/** A snipper cuts where it touches, and everything older than the cut falls away. */
export function cutThreads(simulation: Simulation) {
  const now = gameTick(simulation)
  for (const entity of simulation.query(shade, position2D)) {
    const own = entity.get(shade)!
    if (own.kind !== 'snipper' || now < own.waitUntil) continue
    const at = entity.get(position2D)!
    for (const flyer of simulation.query(ember)) {
      const { thread, ...rest } = flyer.get(ember)!
      const index = thread.findLastIndex((point) => distance2D(point, at) < cutSize)
      if (index < 0) continue
      flyer.set(ember, { ...rest, thread: thread.slice(index + 1) })
      entity.set(shade, { ...own, waitUntil: now + cutRest })
      simulation.trigger(Moments.cut, { position2D: at, player: rest.player })
      break
    }
  }
}
