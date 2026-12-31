// How Saffi moves. On a path she is a distance and a speed, so slopes give and take speed and she cannot leave the line.
import {
  type Vector3D,
  clamp,
  gameTick,
  isDown,
  normalize3D,
  stick,
  takePress,
  ticksPerSecond,
} from '@automataframework/core'
import { type Node, type Step, nodeAt, paths, stepsNear } from '../course.ts'
import { bellows, lidAt } from '../things.ts'
import { type Course, type Hero, type Play, ago } from './state.ts'
import { cry } from './voices.ts'

const tick = 1 / ticksPerSecond
const gravity = 32
const runTop = 17
const speedCap = 38
const jumpPace = 14.4
const dartPace = 33
const dartReach = 10.5
const dartTicks = 16
const towards = (value: number, goal: number, step: number) =>
  value < goal ? Math.min(value + step, goal) : Math.max(value - step, goal)
const sign = (value: number) => (value < 0 ? -1 : 1)

export function move(simulation: Play) {
  const { game } = simulation
  if (game.lostAt >= 0 || game.homeAt >= 0) return
  const { hero } = game
  const [across, down] = stick(simulation, 'move')
  const [more, lower] = stick(simulation, 'arrows')
  const dazed = hero.dazed > 0
  if (dazed) hero.dazed -= 1
  const x = dazed ? 0 : clamp(across + more, -1, 1)
  const low = !dazed && (down + lower > 0.6 || isDown(simulation, 'roll'))
  const press = takePress(simulation, 'jump')
  const wish = { x: Math.abs(x) < 0.2 ? 0 : x, low, press, hold: isDown(simulation, 'jump') }
  if (hero.path >= 0) ground(simulation, wish)
  else air(simulation, wish)
  hero.aside *= 0.88
  hero.turn += (hero.facing - hero.turn) * 0.24
}
type Wish = { x: number; low: boolean; press: boolean; hold: boolean }

function ground(simulation: Play, { x, low, press }: Wish) {
  const { hero } = simulation.game
  const path = paths[hero.path]!
  const here = nodeAt(path, hero.s)
  const twist = path.twists.some(({ from, to }) => hero.s > from && hero.s < to)
  const slope = twist ? 0 : here.way.y
  const pace = Math.abs(hero.speed)
  const way = sign(hero.speed)
  hero.braking = false
  if (low && !hero.curled && pace > 2) {
    hero.curled = true
    cry(simulation, 'curl')
  }
  if (hero.curled) {
    // A ball picks up more on the way down than it loses on the way up.
    hero.speed -= gravity * slope * (hero.speed * slope > 0 ? 0.34 : 1) * tick
    hero.speed = towards(hero.speed, 0, (x * way < 0 ? 12 : 1.6) * tick)
    if (Math.abs(hero.speed) < 1.6 && !low) hero.curled = false
  } else if (low && pace <= 2) {
    hero.speed = towards(hero.speed, 0, 20 * tick)
    if (x) hero.facing = x < 0 ? -1 : 1
    if (hero.wound === 0) cry(simulation, 'wind')
    hero.wound = clamp(hero.wound + 1.5 * tick, 0.02, 1)
  } else {
    if (pace > 0.4 || Math.abs(slope) > 0.45) hero.speed -= gravity * slope * 0.52 * tick
    if (!x) hero.speed = towards(hero.speed, 0, 9 * tick)
    else if (x * hero.speed < 0) {
      hero.speed += x * 42 * tick
      hero.braking = pace > 5
    } else if (pace < runTop * Math.abs(x)) hero.speed = towards(hero.speed, runTop * x, 12.5 * tick)
    // Legs cannot keep up with what a hill gives. A ball can.
    else hero.speed = towards(hero.speed, runTop * x, 4.5 * tick)
  }
  if (!low && hero.wound > 0) {
    hero.speed = hero.facing * (15 + 14 * hero.wound)
    hero.wound = 0
    hero.curled = true
    cry(simulation, 'loose')
  }
  if (twist && pace > 5) hero.speed += way * 3 * tick
  hero.speed = clamp(hero.speed, -speedCap, speedCap)
  if (Math.abs(hero.speed) > 0.5 && !hero.braking) hero.facing = hero.speed < 0 ? -1 : 1
  if (press) return jump(simulation, here)
  // Too slow to hold on where the path is steep or upside down.
  if (here.up.y < (twist ? 0.6 : 0.3) && Math.abs(hero.speed) < 5.5) {
    leave(hero, here, 0)
    hero.dazed = 14
    return
  }
  const before = hero.s
  hero.s += hero.speed * tick
  for (const [index, { top }] of path.loops.entries()) {
    const key = hero.path + '/' + index
    if (before <= top && hero.s > top) hero.topped = [...hero.topped, key]
    if (before > top && hero.s <= top) hero.topped = hero.topped.filter((one) => one !== key)
  }
  const { at, way: along, up } = nodeAt(path, hero.s)
  Object.assign(hero, { at, way: along, up })
  hero.stride += (hero.speed * tick) / (hero.curled ? 4 : 2.6 + Math.abs(hero.speed) * 0.07)
  if (hero.s <= 0 && hero.path === 0) {
    hero.s = 0
    hero.speed = 0
  } else if (hero.s < 0 || hero.s > path.length) leave(hero, nodeAt(path, hero.s), 0)
}

/** Off the path, with the speed she had along it. */
function leave(hero: Hero, { way, up }: Pick<Node, 'way' | 'up'>, push: number) {
  hero.vx = way.x * hero.speed + up.x * push
  hero.vy = way.y * hero.speed + up.y * push
  hero.path = -1
  hero.rising = false
  hero.darted = false
  hero.dartAt = -1
  hero.wound = 0
}
function jump(simulation: Play, here: Node) {
  const { hero } = simulation.game
  // Off a slope she jumps more up than out, or a jump at the top of a ramp would throw her back.
  const up = here.up.y > 0.4 ? normalize3D({ x: here.up.x * 0.3, y: here.up.y, z: 0 }) : here.up
  leave(hero, { way: here.way, up }, jumpPace)
  hero.curled = true
  hero.rising = true
  hero.jumpedAt = gameTick(simulation)
  cry(simulation, 'jump')
}
/** Thrown by bellows or knocked by a crock. */
export function toss(hero: Hero, vx: number, vy: number) {
  hero.path = -1
  hero.vx = vx
  hero.vy = vy
  hero.rising = false
  hero.darted = false
  hero.dartAt = -1
  hero.wound = 0
}

/** The nearest thing ahead that a dart can reach. */
export function dartGoal({ hero, lids, crocks }: Course, now: number): Vector3D | undefined {
  const goals = [
    ...lids.filter(({ brokenAt }) => brokenAt < 0).map((lid) => lidAt(lid, now)),
    ...crocks
      .filter(({ brokenAt }) => brokenAt < 0)
      .map(({ path, s }) => nodeAt(paths[path]!, s))
      .map(({ at, up }) => ({ x: at.x + up.x * 0.7, y: at.y + up.y * 0.7, z: at.z })),
    ...bellows.map(({ at }) => Object.assign({}, at, { y: at.y + 0.5 })),
  ]
  let best: Vector3D | undefined
  let least = dartReach
  for (const goal of goals) {
    const [x, y] = [goal.x - hero.at.x, goal.y - hero.at.y - 0.65]
    if (x * hero.facing < 0.4 || Math.abs(x) > dartReach || y > 4.5) continue
    const far = Math.sqrt(x * x + y * y)
    if (far < least) {
      least = far
      best = goal
    }
  }
  return best
}

function air(simulation: Play, { x, press, hold }: Wish) {
  const { game } = simulation
  const { hero } = game
  const now = gameTick(simulation)
  if (x) {
    hero.facing = x < 0 ? -1 : 1
    if (hero.vx * x < runTop * Math.abs(x)) hero.vx += x * 20 * tick
  }
  if (hero.rising && !hold) {
    hero.vy = Math.min(hero.vy, 6)
    hero.rising = false
  }
  if (hero.vy < 0) hero.rising = false
  if (press && !hero.darted && hero.dazed === 0) {
    hero.darted = true
    hero.dartAt = now
    hero.curled = true
    cry(simulation, 'dart')
    const goal = dartGoal(game, now)
    if (!goal) {
      hero.vx = hero.facing * Math.max(Math.abs(hero.vx) + 5, 20)
      hero.vy = Math.max(hero.vy, 1)
    }
  }
  const darting = ago(now, hero.dartAt) < dartTicks
  const goal = darting ? dartGoal(game, now) : undefined
  if (goal) {
    const [across, high] = [goal.x - hero.at.x, goal.y - hero.at.y - 0.65]
    const far = Math.max(Math.sqrt(across * across + high * high), 0.01)
    hero.vx = (across / far) * dartPace
    hero.vy = (high / far) * dartPace
  } else hero.vy = Math.max(hero.vy - gravity * (darting ? 0.25 : 1) * tick, -42)
  const from = hero.at
  const to = { x: from.x + hero.vx * tick, y: from.y + hero.vy * tick, z: from.z * 0.93 }
  passLoops(hero)
  const found = landing(hero, from, to)
  if (found) return land(simulation, found)
  hero.at = to
  hero.stride += hero.facing * 3.4 * tick
  // Her feet swing back under her.
  const share = 0.12
  const up = { x: hero.up.x * (1 - share), y: hero.up.y * (1 - share) + share, z: hero.up.z * (1 - share) }
  const size = Math.sqrt(up.x * up.x + up.y * up.y + up.z * up.z) || 1
  hero.up = { x: up.x / size, y: up.y / size, z: up.z / size }
  hero.way = { x: hero.up.y, y: -hero.up.x, z: 0 }
}

/** In the air, a loop counts as done once she is past it, and not once she is back before it. */
function passLoops(hero: Hero) {
  for (const [path, { loops }] of paths.entries())
    for (const [index, { x, radius }] of loops.entries()) {
      const key = path + '/' + index
      const done = hero.topped.includes(key)
      if (!done && hero.at.x > x + radius) hero.topped = [...hero.topped, key]
      if (done && hero.at.x < x - radius) hero.topped = hero.topped.filter((one) => one !== key)
    }
}
/** The two ends of a loop cross at its foot. Only the half she has not run yet is solid. */
function open(hero: Hero, { path, from }: Step) {
  return paths[path]!.loops.every((loop, index) => {
    if (Math.abs(from.at.x - loop.x) > loop.radius + 0.5) return true
    return hero.topped.includes(path + '/' + index) ? from.s >= loop.top : from.s <= loop.top
  })
}
type Found = { path: number; s: number }
function landing(hero: Hero, from: Vector3D, to: Vector3D): Found | undefined {
  let best: (Found & { share: number }) | undefined
  for (const step of stepsNear(from.x)) {
    const { at: a, up } = step.from
    const { at: b } = step.to
    if (up.y < -0.2 || hero.vx * up.x + hero.vy * up.y >= 0) continue
    const over = (from.x - a.x) * up.x + (from.y - a.y) * up.y
    const under = (to.x - a.x) * up.x + (to.y - a.y) * up.y
    if (over < -0.12 || under > 0) continue
    const share = over <= 0 ? 0 : over / (over - under)
    const [x, y] = [from.x + (to.x - from.x) * share - a.x, from.y + (to.y - from.y) * share - a.y]
    const [wide, high] = [b.x - a.x, b.y - a.y]
    const along = (x * wide + y * high) / (wide * wide + high * high)
    if (along < -0.02 || along > 1.02 || (best && best.share <= share) || !open(hero, step)) continue
    best = { path: step.path, s: step.from.s + clamp(along) * (step.to.s - step.from.s), share }
  }
  return best
}
function land(simulation: Play, { path, s }: Found) {
  const { hero } = simulation.game
  const { at, way, up } = nodeAt(paths[path]!, s)
  const hard = -(hero.vx * up.x + hero.vy * up.y)
  hero.speed = clamp(hero.vx * way.x + hero.vy * way.y, -speedCap, speedCap)
  hero.aside += hero.at.z - at.z
  Object.assign(hero, { path, s, at, way, up })
  hero.curled = false
  hero.dartAt = -1
  hero.landedAt = gameTick(simulation)
  if (hard > 7) cry(simulation, 'land', clamp(hard / 30))
}
