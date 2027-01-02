import { clamp, gameTick, position2D } from '@automataframework/core'
import { levelBusy } from '@automataframework/extensions/levels'
import { isDead } from '@automataframework/extensions/life'
import { moveBodyTo2D, placeBody2D, setShapeEnabled2D } from '@automataframework/physics/2d'
import { tile } from './levels.ts'
import { type Play, Moments, gate, highSea, keeper, keeperOf, levelOf, lowSea, raft } from './things.ts'

const fastest = 2.4
const gather = 0.16
/** The bell can ring again this soon, even while the sea is still moving. */
export const ringRest = 16
/** A raft's deck stands this far out of the water. */
export const deck = 4
export const raftWidth = tile * 3
export const raftThickness = 6

/** Rings the bell: the whole sea sets off for its other mark. */
export function ring(simulation: Play, player: number): boolean {
  const { sea, life, levels } = simulation.game
  const now = gameTick(simulation)
  const holder = keeperOf(simulation)
  if (!holder || now - sea.rungAt < ringRest || isDead(life) || levelBusy(levels)) return false
  sea.high = !sea.high
  sea.rungAt = now
  simulation.game.rings += 1
  holder.set(keeper, { ...holder.get(keeper)!, rungAt: now })
  simulation.trigger(Moments.ring, { position2D: holder.get(position2D)!, player })
  return true
}

/** The sea gathers speed, then slows into its mark. */
export function moveSea(simulation: Play) {
  const { sea, levels } = simulation.game
  const level = levelOf(levels.now)
  const mark = sea.high ? highSea(level) : lowSea(level)
  const left = mark - sea.y
  if (!left && !sea.speed) return
  const wanted = clamp(left * 0.12, -fastest, fastest)
  sea.speed += clamp(wanted - sea.speed, -gather, gather)
  if (Math.abs(left) < 0.4 && Math.abs(sea.speed) < 0.4) {
    sea.y = mark
    sea.speed = 0
    const holder = keeperOf(simulation)
    if (holder) simulation.trigger(Moments.settle, { position2D: { x: holder.get(position2D)!.x, y: mark } })
  } else sea.y += sea.speed
}

export const raftHeight = (sea: number, { least, most }: { least: number; most: number }) =>
  clamp(sea - deck, least, most)

/** Rafts ride the surface as far as the rock lets them. */
export function moveRafts(simulation: Play) {
  for (const entity of simulation.query(raft, position2D)) {
    const own = entity.get(raft)!
    const { x } = entity.get(position2D)!
    const y = raftHeight(simulation.game.sea.y, own)
    // A raft that arrives with its level is put in place at once.
    if (Math.abs(y - entity.get(position2D)!.y) > tile) placeBody2D(simulation, own.id, { x, y })
    else moveBodyTo2D(simulation, own.id, { x, y })
    entity.set(position2D, { x, y })
  }
}

/** The tide works the gates. A gate never shuts on the keeper. */
export function moveGates(simulation: Play) {
  const { sea, levels } = simulation.game
  const level = levelOf(levels.now)
  const risen = (lowSea(level) - sea.y) / (lowSea(level) - highSea(level))
  const at = keeperOf(simulation)?.get(position2D)
  for (const entity of simulation.query(gate, position2D)) {
    const own = entity.get(gate)!
    const open = own.high ? risen > 0.6 : risen < 0.4
    if (open === own.open) continue
    const place = entity.get(position2D)!
    const inside = at && Math.abs(at.x - place.x) < tile / 2 + 6 && Math.abs(at.y - place.y) < (own.rows * tile) / 2 + 8
    if (!open && inside) continue
    setShapeEnabled2D(simulation, own.id, 0, !open)
    entity.set(gate, { ...own, open, movedAt: gameTick(simulation) })
    simulation.trigger(Moments.gate, { position2D: place })
  }
}
