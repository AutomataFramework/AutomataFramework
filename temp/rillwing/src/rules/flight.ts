// How the roller flies. Diving buys speed, climbing spends it, and flying close to rock or water stores wind.
import {
  type Simulation,
  type SimulationView,
  type Vector3D,
  angleOf,
  buzz,
  clamp,
  cosine,
  gameTick,
  lose,
  playSound,
  popup,
  secondsFromTicks,
  sine,
  stick,
  ticksPerSecond,
  wasPressed,
  win,
} from '@automataframework/core'
import { frameAt, locate, nestAt, place3D, rimHeight, rockNear, startAt } from '../canyon.ts'
import { type Eye, firstEye } from './chase.ts'
import { type Down, hangDown, needed, nest3D } from './down.ts'

export type Flight = {
  place3D: Vector3D
  /** Metres along the river, and metres to the right of it. */
  s: number
  d: number
  yaw: number
  pitch: number
  bank: number
  speed: number
  /** Stored wind, from 0 to 1. */
  wind: number
  /** How near the bird is to rock or water, from 0 to 1. */
  skim: number
  rolledAt: number
  rollWay: number
  hurtAt: number
  splashAt: number
  feathers: number
  down: Down[]
  carried: number
  /** The words that count the down on screen. */
  tally: string
  takenAt: number
  /** The wings: turns of the beat, how hard they beat, and how far they fold. */
  beat: number
  effort: number
  tuck: number
  /** When the bird turned in to its nest, and when it fell. */
  homeAt: number
  settledAt: number
  fellAt: number
  seconds: number
  eye: Eye
}
export type Play = Simulation<Flight> & { game: Flight }
export type PlayView = SimulationView<Flight>

export const cruise = 25
const seconds = 1 / ticksPerSecond
export const rollTicks = 48
const boostTicks = 80
const rollCost = 0.5
const mercy = 100
/** The bird's own size, with its wings let off lightly. */
const girth = 0.9
const ago = (now: number, then: number) => (then < 0 ? Infinity : now - then)

export function newFlight(from = startAt): Flight {
  const at = place3D(from, 0, 26)
  const { along } = frameAt(from)
  const yaw = angleOf(along.x, -along.z)
  return {
    place3D: at,
    s: from,
    d: 0,
    yaw,
    pitch: -0.1,
    bank: 0,
    speed: cruise,
    wind: 0.3,
    skim: 0,
    rolledAt: -1,
    rollWay: 1,
    hurtAt: -1,
    splashAt: -1,
    feathers: 3,
    down: hangDown(),
    carried: 0,
    tally: 'downCount',
    takenAt: -1,
    beat: 0,
    effort: 0.7,
    tuck: 0,
    homeAt: -1,
    settledAt: -1,
    fellAt: -1,
    seconds: 0,
    eye: firstEye(at, yaw),
  }
}
export const heading = (yaw: number, pitch: number): Vector3D => ({
  x: sine(yaw) * cosine(pitch),
  y: sine(pitch),
  z: -cosine(yaw) * cosine(pitch),
})
/** The short way round from one angle to another. */
export function turnTo(from: number, to: number): number {
  const turn = (to - from) % (Math.PI * 2)
  return turn > Math.PI ? turn - Math.PI * 2 : turn < -Math.PI ? turn + Math.PI * 2 : turn
}
const towards = (from: number, to: number, share: number) => from + (to - from) * share

export function fly(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  if (game.fellAt >= 0) return fall(simulation, now)
  if (game.homeAt >= 0) return land(simulation, now)
  const [x, down] = stick(simulation, 'fly')
  const roll = wasPressed(simulation, 'roll') && game.wind >= rollCost && ago(now, game.rolledAt) > rollTicks
  if (roll) {
    game.wind -= rollCost
    game.rolledAt = now
    game.rollWay = x < -0.1 ? -1 : 1
    playSound(simulation, 'whoosh')
    buzz(simulation, 30)
  }
  const boost = ago(now, game.rolledAt) < boostTicks
  const { along } = frameAt(game.s + game.speed * 0.35)
  const downstream = angleOf(along.x, -along.z)
  // Let go of the stick and the bird follows the river by itself.
  const adrift = turnTo(game.yaw, downstream)
  const turn = x * 1.42 * Math.sqrt(cruise / game.speed) + adrift * (1 - Math.min(Math.abs(x) * 1.6, 1)) * 1.3
  game.yaw += turn * seconds
  game.yaw = downstream - clamp(turnTo(game.yaw, downstream), -1.1, 1.1)
  game.bank = towards(game.bank, clamp(turn * 0.78, -1.15, 1.15), 0.1)
  const roof = rimHeight(game.s, game.d < 0 ? -1 : 1) + 5
  const lid = clamp((roof - game.place3D.y) / 9, -0.4, 1)
  const wish = Math.min(-down * 0.78, lid)
  game.pitch = towards(game.pitch, wish, 0.075)
  const pull = -sine(game.pitch) * 19 + (cruise - game.speed) * 0.34
  game.speed = clamp(game.speed + pull * seconds, 14, 46)
  if (boost) game.speed = towards(game.speed, 47, 0.09)
  move(game, heading(game.yaw, game.pitch))
  touch(simulation, now, boost)
  beatWings(game, now)
  gather(simulation, now, boost)
  game.seconds = Math.floor(secondsFromTicks(now))
  if (game.s > nestAt - 84 && game.homeAt < 0) {
    game.homeAt = now
    playSound(simulation, 'call')
  }
}

function move(game: Flight, way: Vector3D) {
  const step = game.speed * seconds
  game.place3D = {
    x: game.place3D.x + way.x * step,
    y: game.place3D.y + way.y * step,
    z: game.place3D.z + way.z * step,
  }
  Object.assign(game, locate(game.place3D, game.s + step))
}

/** Meets the water softly and the rock hard. Near misses of either one store wind. */
function touch(simulation: Play, now: number, boost: boolean) {
  const { game } = simulation
  const lowest = 0.75
  if (game.place3D.y < lowest) {
    game.place3D.y = lowest
    game.pitch = Math.max(game.pitch, 0)
    if (ago(now, game.splashAt) > 22) {
      game.splashAt = now
      playSound(simulation, 'splash', { volume: 0.5 })
    }
  }
  const { gap, out3D } = rockNear(game.place3D, game.s, game.d)
  const near = Math.min(gap - girth, game.place3D.y - lowest)
  const skim = clamp(1 - near / 4.6)
  game.skim = towards(game.skim, skim, 0.12)
  if (!boost && ago(now, game.hurtAt) > mercy) game.wind = clamp(game.wind + skim * seconds * 0.42)
  if (gap >= girth) return
  const { place3D: at } = game
  const push = girth - gap + 0.02
  game.place3D = {
    x: at.x + out3D.x * push,
    y: at.y + out3D.y * push,
    z: at.z + out3D.z * push,
  }
  const way = heading(game.yaw, game.pitch)
  const into = Math.min(way.x * out3D.x + way.y * out3D.y + way.z * out3D.z, 0)
  // Glance off, always with some of the way still running downstream.
  const off = {
    x: way.x - out3D.x * into * 1.5,
    y: way.y - out3D.y * into * 1.5,
    z: way.z - out3D.z * into * 1.5,
  }
  game.yaw = angleOf(off.x, -off.z)
  game.pitch = clamp(off.y, -0.7, 0.7)
  if (ago(now, game.rolledAt) < rollTicks || ago(now, game.hurtAt) < mercy) return
  game.hurtAt = now
  game.feathers -= 1
  game.speed = Math.max(game.speed * 0.62, 14)
  playSound(simulation, 'thump')
  buzz(simulation, 90)
  if (game.feathers <= 0) game.fellAt = now
}

function beatWings(game: Flight, now: number) {
  const climbing = clamp(game.pitch * 1.6 + (cruise + 2 - game.speed) / 12, 0, 1)
  const diving = clamp((-game.pitch - 0.2) * 2)
  const boosted = ago(now, game.rolledAt)
  // A glide, broken by a few beats now and then.
  const lazy = sine(now / 34) > 0.35 ? 0.62 : 0.06
  game.effort = towards(
    game.effort,
    boosted < boostTicks && boosted > rollTicks * 0.6 ? 1 : Math.max(climbing, lazy) * (1 - diving),
    0.09,
  )
  game.tuck = towards(game.tuck, boosted < rollTicks * 0.8 ? 0.85 : diving * 0.8, 0.11)
  game.beat += (2.1 + game.effort * 1.5) * seconds
}

function gather(simulation: Play, now: number, boost: boolean) {
  const { game } = simulation
  const { place3D: at } = game
  for (const one of game.down) {
    if (one.taken) continue
    const [x, y, z] = [at.x - one.at3D.x, at.y - one.at3D.y, at.z - one.at3D.z]
    const far = Math.sqrt(x * x + y * y + z * z)
    // A burst draws in every piece it passes.
    const pull = boost ? 13 : 6.5
    if (far < pull) {
      const share = clamp((game.speed * seconds * 1.5) / Math.max(far, 0.1), 0, 0.5)
      one.at3D = {
        x: one.at3D.x + x * share,
        y: one.at3D.y + y * share,
        z: one.at3D.z + z * share,
      }
    }
    if (far > 2.4) continue
    one.taken = true
    game.takenAt = now
    game.carried += 1
    const left = game.down.filter(({ string, taken }) => string === one.string && !taken).length
    playSound(simulation, 'down-' + (5 - Math.min(left, 4)))
    if (left === 0) game.wind = clamp(game.wind + 0.2)
    if (game.carried === needed) {
      game.tally = 'downEnough'
      popup(simulation, 'enoughDown')
    }
  }
}

const landTicks = 260
/** The last glide is the bird's own: up over the water, a flare, and down onto the nest. */
function land(simulation: Play, now: number) {
  const { game } = simulation
  const { place3D: at } = game
  const perch = { ...nest3D, y: nest3D.y + 0.5 }
  const gone = {
    x: perch.x - at.x,
    y: perch.y + 2.6 - at.y,
    z: perch.z - at.z,
  }
  const flat = Math.sqrt(gone.x * gone.x + gone.z * gone.z)
  if (flat < 2 || ago(now, game.homeAt) > landTicks * 1.6) {
    game.place3D = {
      x: towards(at.x, perch.x, 0.09),
      y: towards(at.y, perch.y, 0.09),
      z: towards(at.z, perch.z, 0.09),
    }
    game.pitch = towards(game.pitch, 0.1, 0.05)
    game.bank = towards(game.bank, 0, 0.1)
    game.speed = towards(game.speed, 0, 0.1)
    game.tuck = towards(game.tuck, 1, 0.035)
    game.effort = towards(game.effort, 0, 0.05)
    if (game.tuck < 0.93) return
    if (game.settledAt < 0) game.settledAt = now
    if (ago(now, game.settledAt) <= 130) return
    if (game.carried >= needed) win(simulation)
    else lose(simulation)
    return
  }
  const turn = turnTo(game.yaw, angleOf(gone.x, -gone.z))
  game.yaw += turn * 0.05
  game.bank = towards(game.bank, clamp(turn * 1.6, -0.9, 0.9), 0.08)
  const flare = clamp(1 - flat / 24)
  game.speed = towards(game.speed, Math.max(26 * Math.min(flat / 34, 1), 6), 0.05)
  const way = heading(game.yaw, clamp(angleOf(gone.y, flat), -0.7, 0.8))
  game.pitch = towards(game.pitch, clamp(angleOf(gone.y, flat), -0.6, 0.6) + flare * 0.75, 0.07)
  game.effort = towards(game.effort, 0.35 + flare * 0.65, 0.06)
  game.tuck = towards(game.tuck, 0, 0.1)
  game.beat += (2 + flare * 2.4) * seconds
  game.skim = towards(game.skim, 0, 0.1)
  move(game, way)
  const { gap, out3D } = rockNear(game.place3D, game.s, game.d)
  if (gap < 1 && flat > 9)
    game.place3D = {
      x: game.place3D.x + out3D.x * (1 - gap),
      y: game.place3D.y + out3D.y * (1 - gap),
      z: game.place3D.z + out3D.z * (1 - gap),
    }
}

function fall(simulation: Play, now: number) {
  const { game } = simulation
  game.pitch = towards(game.pitch, -1.2, 0.03)
  game.bank += 0.09
  game.tuck = towards(game.tuck, 0.6, 0.05)
  game.speed = towards(game.speed, 17, 0.05)
  move(game, heading(game.yaw, game.pitch))
  const { gap, out3D } = rockNear(game.place3D, game.s, game.d)
  if (gap < girth) {
    const { place3D: at } = game
    const push = girth - gap
    game.place3D = {
      x: at.x + out3D.x * push,
      y: at.y + out3D.y * push,
      z: at.z + out3D.z * push,
    }
  }
  if (game.place3D.y < 0.7) {
    if (game.splashAt < game.fellAt) {
      game.splashAt = now
      playSound(simulation, 'splash')
    }
    game.place3D.y = 0.7
  }
  if (now - game.fellAt > 95) lose(simulation)
}
