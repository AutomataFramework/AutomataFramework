import { type Vector2D, gameTick, position2D } from '@automataframework/core'
import { hurt, isDead } from '@automataframework/extensions/life'
import { levelBusy } from '@automataframework/extensions/levels'
import { type Play, Moments, crab, jelly, keeper, keeperOf, urchin } from './things.ts'
import { gravity, throwKeeper } from './keeper.ts'
import { lifeRules } from './rules.ts'

/** A dry jelly is this tall, and throws the keeper this fast. */
const bounce = { speed: 404, ticks: 24 }
const crabPace = 0.55

/** Crabs walk the dry floor. Under water each one sits in its shell and stings nobody. */
export function moveCrabs(simulation: Play) {
  const { sea } = simulation.game
  for (const entity of simulation.query(crab, position2D)) {
    const own = entity.get(crab)!
    const at = entity.get(position2D)!
    const tucked = at.y - 6 > sea.y
    const turn = own.way > 0 ? at.x >= own.to : at.x <= own.from
    const way = turn ? -own.way : own.way
    if (tucked !== own.tucked || way !== own.way) entity.set(crab, { ...own, tucked, way })
    if (!tucked && own.to > own.from) entity.set(position2D, { x: at.x + way * crabPace, y: at.y })
  }
}

/** Jellies hang in the water. When it leaves they drop to the floor, and there they are as good as a drum. */
export function moveJellies(simulation: Play) {
  const { sea } = simulation.game
  for (const entity of simulation.query(jelly, position2D)) {
    const own = { ...entity.get(jelly)! }
    const at = entity.get(position2D)!
    let { y } = at
    const wet = y > sea.y - 2
    if (wet && y >= own.home) {
      own.speed = Math.max(-1.3, own.speed - 0.08)
      y = Math.max(own.home, y + own.speed, sea.y - 2)
      own.dry = false
      if (y === own.home) own.speed = 0
    } else if (!wet) {
      own.speed = Math.min(6, own.speed + gravity / 3600)
      y = Math.min(own.floor, y + own.speed)
      own.dry = y === own.floor
      if (own.dry) own.speed = 0
    }
    entity.set(jelly, own)
    entity.set(position2D, { x: at.x, y })
  }
}

const near = (from: Vector2D, to: Vector2D, across: number, down: number) =>
  Math.abs(from.x - to.x) < across && Math.abs(from.y - to.y) < down

/** Everything that stings, and the jellies that throw. */
export function touchCreatures(simulation: Play) {
  const { life, levels, homeAt } = simulation.game
  const entity = keeperOf(simulation)
  if (!entity || isDead(life) || levelBusy(levels) || homeAt) return
  const now = gameTick(simulation)
  const at = entity.get(position2D)!
  const own = entity.get(keeper)!
  const sting = (from: Vector2D) => {
    const result = hurt(simulation, simulation.state, life, 1, lifeRules, from)
    if (result === 'safe') return
    const away = at.x < from.x ? -1 : 1
    throwKeeper(simulation, entity, { x: away * 120, y: -190 }, { knocked: 12 })
    simulation.trigger(Moments.sting, { position2D: at, player: 0 })
  }
  for (const other of simulation.query(jelly, position2D)) {
    const place = other.get(position2D)!
    const jellyOwn = other.get(jelly)!
    if (!jellyOwn.dry) {
      if (own.swimming && near(at, place, 11, 12)) sting(place)
    } else if (near(at, place, 13, 17) && at.y < place.y - 5 && own.velocity.y >= 0 && now >= own.bounceUntil) {
      throwKeeper(simulation, entity, { x: own.velocity.x, y: -bounce.speed }, { bounce: bounce.ticks })
      other.set(jelly, { ...jellyOwn, squashedAt: now })
      simulation.trigger(Moments.bounce, { position2D: place, player: 0 })
      return
    }
  }
  for (const other of simulation.query(crab, position2D)) {
    const place = other.get(position2D)!
    if (!other.get(crab)!.tucked && near(at, place, 11, 14)) return sting(place)
  }
  for (const other of simulation.query(urchin, position2D)) {
    const place = other.get(position2D)!
    if (near(at, place, 11, 15)) return sting(place)
  }
}
