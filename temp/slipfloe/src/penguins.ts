import {
  type Entity,
  type Vector2D,
  clamp,
  clampLength2D,
  distance2D,
  gameTick,
  isDown,
  length2D,
  position2D,
  stick,
} from '@automataframework/core'
import {
  addBody2D,
  bodyPosition2D,
  bodyVelocity2D,
  removeBody2D,
  setBodyVelocity2D,
} from '@automataframework/physics/2d'
import { think } from './bot.ts'
import { tileAt } from './ice.ts'
import { type Play, Moments, bodyOf, middle, newPenguin, penguin, radiusOf, water } from './state.ts'

export const windUp = 40
const walk = { speed: 78, push: 3.6 }
const slide = { least: 130, most: 330, ticks: 24 }
const still = { x: 0, y: 0 }

const homeOf = (place: number): Vector2D => ({ x: middle.x + (place ? 50 : -50), y: middle.y })
/** In the order of their places, whatever order the world keeps them in. */
export const penguins = (simulation: Pick<Play, 'query'>): Entity[] =>
  [...simulation.query(penguin, position2D)].toSorted((a, b) => a.get(penguin)!.place - b.get(penguin)!.place)

function addBody(simulation: Play, place: number, fish: number, at: Vector2D, velocity2D = still) {
  addBody2D(
    simulation,
    bodyOf(place),
    {
      type: 'rigidbody',
      linearDamping: 1.3,
      velocity2D,
      shapes: [{ shape: 'circle', radius: radiusOf(fish), bounce: 0.9, friction: 0 }],
    },
    at,
  )
}

export function addPenguin(simulation: Play, place: number) {
  const at = homeOf(place)
  addBody(simulation, place, 0, at)
  simulation.spawn(penguin({ ...newPenguin(), place, facing: { x: place ? -1 : 1, y: 0 } }), position2D(at))
}

/** Dry, thin and back on their own side for the next round. */
export function resetPenguins(simulation: Play) {
  for (const entity of penguins(simulation)) {
    const { place, wetAt } = entity.get(penguin)!
    if (!wetAt) removeBody2D(simulation, bodyOf(place))
    entity.destroy()
    addPenguin(simulation, place)
  }
}

export function stopPenguins(simulation: Play) {
  for (const entity of penguins(simulation)) {
    const own = entity.get(penguin)!
    entity.set(penguin, { ...own, charge: 0, slideUntil: 0 })
    if (!own.wetAt) setBodyVelocity2D(simulation, bodyOf(own.place), still)
  }
}

/** Walk with the stick. Hold Slide to wind up, and let go to shoot across the ice on your belly. */
export function movePenguins(simulation: Play) {
  const { game } = simulation
  if (game.held) return
  const now = gameTick(simulation)
  for (const entity of penguins(simulation)) {
    const own = { ...entity.get(penguin)! }
    if (own.wetAt) continue
    const id = bodyOf(own.place)
    const velocity = bodyVelocity2D(simulation, id)
    const free = game.phase === 'fight' && now >= own.dizzyUntil
    const wish = own.place === 1 && game.alone ? think(simulation, entity, own) : read(simulation, own.place)
    const push = free ? clampLength2D(wish.push, 1) : still
    const pushed = length2D(push)
    const sliding = now < own.slideUntil
    if (!sliding && pushed > 0.2) own.facing = { x: push.x / pushed, y: push.y / pushed }
    if (free && wish.slide && !sliding) own.charge = Math.min(windUp, own.charge + 1)
    else if (own.charge) {
      if (free && !sliding) {
        const share = own.charge / windUp
        const speed = slide.least + (slide.most - slide.least) * share
        setBodyVelocity2D(simulation, id, { x: own.facing.x * speed, y: own.facing.y * speed })
        own.slideUntil = now + slide.ticks
        simulation.trigger(Moments.slide, { position2D: entity.get(position2D)!, strength: share, player: own.place })
      }
      own.charge = 0
      entity.set(penguin, own)
      continue
    }
    if (!sliding) {
      const speed = length2D(velocity)
      const grip = walk.push * (own.charge ? 0.3 : 1) * (1 - own.fish * 0.12)
      let next = { x: velocity.x + push.x * grip, y: velocity.y + push.y * grip }
      // Feet cannot go faster than a walk, but they cannot stop a shove at once either.
      const most = now < own.dizzyUntil ? speed : Math.max(walk.speed, speed * 0.95)
      next = clampLength2D(next, most)
      setBodyVelocity2D(simulation, id, next)
    }
    entity.set(penguin, own)
  }
}

function read(simulation: Play, place: number) {
  const [x, y] = stick(simulation, 'move', place)
  return { push: { x, y }, slide: isDown(simulation, 'slide', place) }
}

/** Belly first into the other one throws them further than the bump alone. */
export function shovePenguins(simulation: Play) {
  const [one, other] = penguins(simulation)
  if (!one || !other || simulation.game.held) return
  const now = gameTick(simulation)
  const [first, second] = [{ ...one.get(penguin)! }, { ...other.get(penguin)! }]
  if (first.wetAt || second.wetAt) return
  const [from, to] = [bodyPosition2D(simulation, bodyOf(0)), bodyPosition2D(simulation, bodyOf(1))]
  const apart = distance2D(from, to)
  if (apart > radiusOf(first.fish) + radiusOf(second.fish) + 2.5 || apart === 0) return
  const line = { x: (to.x - from.x) / apart, y: (to.y - from.y) / apart }
  const [mine, theirs] = [bodyVelocity2D(simulation, bodyOf(0)), bodyVelocity2D(simulation, bodyOf(1))]
  const closing = (mine.x - theirs.x) * line.x + (mine.y - theirs.y) * line.y
  if (closing < 60) return
  const throwBack = (own: typeof first, way: number, velocity: Vector2D) => {
    Object.assign(own, { dizzyUntil: now + 16, charge: 0, slideUntil: 0 })
    const extra = (closing * 0.45 * way) / (1 + own.fish * 0.35)
    const thrown = { x: velocity.x + line.x * extra, y: velocity.y + line.y * extra }
    setBodyVelocity2D(simulation, bodyOf(own.place), thrown)
  }
  // The bump takes the speed out of a slide, so a good aim does not carry both of them into the sea.
  const brake = (own: typeof first, velocity: Vector2D) => {
    own.slideUntil = 0
    setBodyVelocity2D(simulation, bodyOf(own.place), { x: velocity.x * 0.3, y: velocity.y * 0.3 })
  }
  const [slides, slid] = [now < first.slideUntil, now < second.slideUntil]
  if (!slides && !slid) return
  if (slides) throwBack(second, 1, theirs)
  else brake(second, theirs)
  if (slid) throwBack(first, -1, mine)
  else brake(first, mine)
  simulation.game.shoves += 1
  one.set(penguin, first)
  other.set(penguin, second)
  const between = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
  simulation.trigger(Moments.shove, { position2D: between, strength: clamp(closing / 400) })
}

/** After the physics: reads where everyone got to, who found the fish and who got wet. */
export function followBodies(simulation: Play) {
  const { game } = simulation
  if (game.held) return
  const now = gameTick(simulation)
  for (const entity of penguins(simulation)) {
    const own = { ...entity.get(penguin)! }
    if (own.wetAt) continue
    const id = bodyOf(own.place)
    const at = bodyPosition2D(simulation, id)
    entity.set(position2D, at)
    if (game.phase !== 'fight' && game.phase !== 'over') continue
    if (tileAt(game, at) === water) {
      removeBody2D(simulation, id)
      entity.set(penguin, { ...own, wetAt: now, charge: 0, slideUntil: 0 })
      simulation.trigger(Moments.splash, { position2D: at, player: own.place })
    } else if (game.fish && distance2D(at, game.fish) < radiusOf(own.fish) + 6) {
      game.fish = null
      if (own.fish < 3) {
        // A body keeps its size for life, so a rounder penguin is a new one.
        const velocity = bodyVelocity2D(simulation, id)
        removeBody2D(simulation, id)
        addBody(simulation, own.place, own.fish + 1, at, velocity)
        entity.set(penguin, { ...own, fish: own.fish + 1 })
      }
      simulation.trigger(Moments.gulp, { position2D: at, player: own.place })
    }
  }
}
