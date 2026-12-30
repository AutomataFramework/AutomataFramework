// The way from the first level to the last: lamps, doors, finds, deaths and the Undertow.
import { type Vector2D, clamp, gameTick, lose, position2D, ticksFromSeconds, win } from '@automataframework/core'
import { type GoalsFile, completeGoal } from '@automataframework/extensions/goals'
import { type FoundFile, findThing } from '@automataframework/extensions/journal'
import {
  door,
  levelBusy,
  reachCheckpoint,
  savePoint,
  updateLevels,
  useDoor,
} from '@automataframework/extensions/levels'
import { isDead, kill, updateLife } from '@automataframework/extensions/life'
import { type StatsFile, earn } from '@automataframework/extensions/stats'
import { type TipsFile, showTip } from '@automataframework/extensions/tips'
import { enterLevel } from './furnish.ts'
import { placeKeeper } from './keeper.ts'
import { levels, tile } from './levels.ts'
import { widthOf } from './map.ts'
import { challenge, lifeRules } from './rules.ts'
import { type Play, Moments, eye, keeperOf, lastBell, levelOf, page, pearl, tip } from './things.ts'

export const pearlTotal = levels.reduce((sum, { rows }) => sum + rows.join('').split('o').length - 1, 0)
/** The last bell rings out this long before the end screen. */
export const homeTicks = ticksFromSeconds(2.6)
const swift = ticksFromSeconds(360)
const fewRings = 24

export function startVoyage(simulation: Play) {
  const { game } = simulation
  const { hearts, flags } = challenge(simulation)
  game.life.health.now = game.life.health.most = hearts
  game.flags = flags
  enterLevel(simulation, levels[0]!)
  simulation.spawn(eye(), position2D(lookingAt(simulation, game.life.respawn.position2D)))
}

const near = (from: Vector2D, to: Vector2D, across: number, down = across) =>
  Math.abs(from.x - to.x) < across && Math.abs(from.y - to.y) < down

function celebrate(simulation: Play, id: string) {
  const { game } = simulation
  earn(simulation, simulation.content<StatsFile>('stats', 'feats'), game.rules, id)
}

/** Pearls, pages of the log and the tips along the way. */
function pickUp(simulation: Play, at: Vector2D) {
  const { game } = simulation
  for (const entity of simulation.query(pearl, position2D)) {
    const place = entity.get(position2D)!
    if (!near(at, place, 14, 18)) continue
    game.pearls.push(entity.get(pearl)!.id)
    simulation.trigger(Moments.pearl, { position2D: { ...place }, player: 0 })
    entity.destroy()
    if (game.pearls.length === pearlTotal) celebrate(simulation, 'all-pearls')
  }
  for (const entity of simulation.query(page, position2D)) {
    const place = entity.get(position2D)!
    if (!near(at, place, 14, 18)) continue
    if (findThing(simulation, simulation.content<FoundFile>('found', 'log'), game.rules, entity.get(page)!.id)) {
      game.pages += 1
      simulation.trigger(Moments.page, { position2D: { ...place }, player: 0 })
    }
    entity.destroy()
    if (game.pages === levels.length) celebrate(simulation, 'all-pages')
  }
  for (const entity of simulation.query(tip, position2D)) {
    if (!near(at, entity.get(position2D)!, 36, 70)) continue
    const lessons = simulation.content<TipsFile>('tips', 'lessons')
    showTip(simulation, lessons, game.rules, entity.get(tip)!.id, { tick: gameTick(simulation), player: 0 })
    entity.destroy()
  }
}

/** A lamp lights once. It mends every heart and keeps the place. */
function lightLamps(simulation: Play, at: Vector2D) {
  const { life, levels: way, lamps } = simulation.game
  for (const entity of simulation.query(savePoint, position2D)) {
    const id = `${way.now}-${entity.get(savePoint)!.id}`
    const place = entity.get(position2D)!
    if (lamps.includes(id) || !near(at, place, 14, 24)) continue
    lamps.push(id)
    life.health.now = life.health.most
    reachCheckpoint(simulation, life, way, place)
    simulation.trigger(Moments.lamp, { position2D: { ...place }, player: 0 })
  }
}

function leave(simulation: Play, at: Vector2D) {
  const { game } = simulation
  const goals = simulation.content<GoalsFile>('goals', 'course')
  for (const entity of simulation.query(door, position2D)) {
    if (entity.get(door)!.id !== 'out' || !near(at, entity.get(position2D)!, 12, 22)) continue
    if (!useDoor(simulation.state, game.levels, entity.get(door)!)) continue
    completeGoal(simulation, goals, game.rules, game.levels.now)
    simulation.trigger(Moments.exit, { position2D: at, player: 0 })
  }
  for (const entity of simulation.query(lastBell, position2D)) {
    if (!near(at, entity.get(position2D)!, 14, 22)) continue
    completeGoal(simulation, goals, game.rules, game.levels.now)
    game.homeAt = gameTick(simulation)
    game.sea.high = true
    simulation.trigger(Moments.home, { position2D: at, player: 0 })
    if (!game.life.deaths) celebrate(simulation, 'unbroken')
    if (game.time < swift) celebrate(simulation, 'swift')
    if (game.rings <= fewRings) celebrate(simulation, 'quiet')
  }
}

export function touchPlaces(simulation: Play) {
  const { game } = simulation
  const at = keeperOf(simulation)?.get(position2D)
  if (game.homeAt || !at || isDead(game.life) || levelBusy(game.levels)) return
  game.time += 1
  pickUp(simulation, at)
  lightLamps(simulation, at)
  leave(simulation, at)
}

/** In the last level the dark comes on from the left, a little faster when the keeper is far ahead. */
export function chase(simulation: Play) {
  const { game } = simulation
  const at = keeperOf(simulation)?.get(position2D)
  const level = levelOf(game.levels.now)
  if (!level.chased || !at || game.homeAt || isDead(game.life) || gameTick(simulation) < game.dark.from) return
  const ahead = at.x - game.dark.x
  game.dark.x += challenge(simulation).dark * (ahead > 260 ? 2 : 1)
  if (ahead < 4) kill(simulation, simulation.state, game.life, lifeRules)
}

/** Changes levels behind the fade, and brings the keeper back after a death. */
export function travel(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  const arrived = updateLevels(simulation, simulation.state, game.levels)
  if (arrived) {
    enterLevel(simulation, levelOf(arrived.to))
    cutTo(simulation)
  }
  if (updateLife(simulation, simulation.state, game.life, lifeRules)) {
    if (!game.flags) return lose(simulation)
    game.flags -= 1
    const place = game.life.respawn.position2D
    placeKeeper(simulation, keeperOf(simulation)!, place)
    cutTo(simulation)
    game.dark = { x: place.x - 260, from: now + ticksFromSeconds(3) }
  }
  if (game.homeAt && now === game.homeAt + homeTicks) win(simulation)
}

/** The view is at least this wide and tall. */
const view = 240
const lookAhead = { x: 22, y: -14 }
function lookingAt(simulation: Play, at: Vector2D): Vector2D {
  const level = levelOf(simulation.game.levels.now)
  return {
    x: clamp(at.x + lookAhead.x, view / 2, widthOf(level) * tile - view / 2),
    y: clamp(at.y + lookAhead.y, 0, level.rows.length * tile - view / 2),
  }
}

/** Puts the camera on the keeper at once, as a voyage or a level begins. */
function cutTo(simulation: Play) {
  for (const entity of simulation.query(eye))
    entity.set(position2D, lookingAt(simulation, simulation.game.life.respawn.position2D))
}

const step = (gap: number, share: number) => clamp(gap * share, -7, 7)

/** The camera looks a little ahead of the keeper, and shows as much of the level as it can. */
export function moveEye(simulation: Play) {
  const at = keeperOf(simulation)?.get(position2D)
  if (!at) return
  const goal = lookingAt(simulation, at)
  for (const entity of simulation.query(eye, position2D)) {
    const { x, y } = entity.get(position2D)!
    entity.set(position2D, { x: x + step(goal.x - x, 0.1), y: y + step(goal.y - y, 0.075) })
  }
}
