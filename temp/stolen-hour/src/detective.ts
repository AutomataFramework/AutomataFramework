// Walking about, and looking at the nearest thing or talking to the nearest person.
import { type Vector2D, clamp, distanceSquared2D, hint, position2D, stick, wasPressed } from '@automataframework/core'
import { levelBusy, useDoor } from '@automataframework/extensions/levels'
import { talkHolds } from '@automataframework/extensions/talk'
import { deskOf } from './desk.ts'
import { inScene } from './people.ts'
import { type Play, Moments, detective, turn } from './things.ts'
import { isOpen, sights, world } from './town.ts'

const speed = 1.35
const quickStep = 1.55
const talkReach = 28
/** Half the width of a pair of feet, and how deep they are. */
const feet = { x: 5, y: 3 }
const free = (x: number, y: number) =>
  isOpen(x - feet.x, y - feet.y) &&
  isOpen(x + feet.x, y - feet.y) &&
  isOpen(x - feet.x, y + feet.y) &&
  isOpen(x + feet.x, y + feet.y)

export function moveDetectives(simulation: Play) {
  const { game } = simulation
  for (const entity of simulation.query(detective, position2D)) {
    const own = entity.get(detective)!
    const at = entity.get(position2D)!
    const [x, y] = [0, 1].map((axis) =>
      clamp(stick(simulation, 'move', own.player)[axis]! + stick(simulation, 'walk', own.player)[axis]!, -1, 1),
    ) as [number, number]
    const length = Math.hypot(x, y)
    const held = levelBusy(game.levels) || inScene(simulation) || talkHolds(game.talks, own.player)
    own.moving = length > 0.15 && !held
    if (!own.moving) continue
    const pace = (speed * (game.time < game.fastUntil ? quickStep : 1)) / Math.max(1, length)
    const next = { x: at.x + x * pace, y: at.y + y * pace }
    // Each way on its own, so a detective slides along a wall.
    if (free(next.x, at.y)) at.x = next.x
    if (free(at.x, next.y)) at.y = next.y
    turn(own.facing, x, y)
    const stride = own.stride + pace * length
    if (Math.floor(stride / 14) !== Math.floor(own.stride / 14)) simulation.trigger(Moments.step, { position2D: at })
    own.stride = stride
    entity.set(detective, own)
    entity.set(position2D, at)
  }
}

type Reach = { about: string; label: string; at: Vector2D; far: number }
function inReach({ game }: Play, at: Vector2D): Reach[] {
  const near: Reach[] = []
  for (const [about, person] of Object.entries(game.people)) {
    const far = distanceSquared2D(at, person.position2D)
    if (far < talkReach ** 2)
      near.push({ about, label: 'talk', at: { x: person.position2D.x, y: person.position2D.y - 26 }, far })
  }
  for (const { id, x, y, reach, label } of sights) {
    const far = distanceSquared2D(at, { x, y })
    if (far < reach ** 2) near.push({ about: id, label, at: { x, y: y - 26 }, far })
  }
  return near.toSorted((one, two) => one.far - two.far)
}

export function lookAround(simulation: Play) {
  const { game } = simulation
  if (inScene(simulation) || levelBusy(game.levels) || game.lostAt) return
  for (const entity of simulation.query(detective, position2D)) {
    const own = entity.get(detective)!
    if (talkHolds(game.talks, own.player)) continue
    const things = inReach(simulation, entity.get(position2D)!)
    const picked = things.length > 1 && wasPressed(simulation, 'next', own.player) ? own.picked + 1 : own.picked
    const lit = things.length ? picked % things.length : 0
    if (lit !== own.picked) entity.set(detective, { ...own, picked: lit })
    if (own.player === 0 && simulation.state.tick >= game.quietUntil)
      for (const [index, { label, at, about }] of things.entries())
        hint(simulation, { label, at, thing: about, lit: index === lit, box: { width: 18, height: 24 } })
    const thing = things[lit]
    if (thing && wasPressed(simulation, 'use', own.player))
      deskOf(simulation).talker.start(simulation, simulation.state, game.talks, game.rules, thing.about, {
        player: own.player,
      })
  }
}

/** The gate between the market and the docks. */
export function passGate(simulation: Play) {
  const { game } = simulation
  if (inScene(simulation)) return
  for (const entity of simulation.query(detective, position2D)) {
    const { x } = entity.get(position2D)!
    const middle = world.width / 2
    const way = game.levels.now === 'market' ? x > middle - 14 : x < middle + 14
    if (!way) continue
    const door = game.levels.now === 'market' ? { to: 'docks', arrive: 'west' } : { to: 'market', arrive: 'east' }
    if (useDoor(simulation.state, game.levels, door)) simulation.trigger(Moments.door, {})
  }
}
