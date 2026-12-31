// What happens when Saffi meets something: beads, crocks, lids, jars, bellows, slicks, lamps, a long fall and the kiln.
import { type Vector3D, clamp, gameTick, lose, playSound, secondsFromTicks, win } from '@automataframework/core'
import { deepAt, nodeAt, paths } from '../course.ts'
import { bellows, kiln, lamps, lidAt, setCrocks, setJars, setLids, slicks } from '../things.ts'
import { toss } from './run.ts'
import { type Play, ago, heroAt, toppedBefore } from './state.ts'
import { cry } from './voices.ts'

const mercy = 110
/** The middle of her body, a little over her feet. */
const middleOf = ({ at, up }: { at: Vector3D; up: Vector3D }, lift = 0.65): Vector3D => ({
  x: at.x + up.x * lift,
  y: at.y + up.y * lift,
  z: at.z + up.z * lift,
})
const gap = (a: Vector3D, b: Vector3D) => {
  const [x, y] = [a.x - b.x, a.y - b.y]
  return Math.sqrt(x * x + y * y)
}

export function meet(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  if (game.lostAt >= 0) return goBack(simulation, now)
  if (game.homeAt >= 0) return comeHome(simulation, now)
  game.seconds = Math.floor(secondsFromTicks(now))
  walkCrocks(simulation, now)
  gather(simulation, now)
  fight(simulation, now)
  if (game.lostAt >= 0) return
  useCourse(simulation, now)
  const { hero } = game
  if (hero.at.y < deepAt(hero.at.x)) loseEmber(simulation, now)
  if (hero.at.x > kiln.at.x - 13 && hero.path >= 0) {
    game.homeAt = now
    cry(simulation, 'kiln')
  }
}

function walkCrocks({ game }: Play, now: number) {
  for (const crock of game.crocks) {
    if (crock.brokenAt >= 0 || (now + Math.floor(crock.s)) % 150 < 34) continue
    crock.s += crock.way * 0.03
    if (crock.s < crock.from) crock.way = 1
    if (crock.s > crock.to) crock.way = -1
  }
}

function gather(simulation: Play, now: number) {
  const { game } = simulation
  const { hero } = game
  const here = middleOf(hero, 0.8)
  for (const bead of game.beads) {
    if (bead.taken || Math.abs(bead.x - here.x) > 2 || gap(bead, here) > 1.35 || Math.abs(bead.z - here.z) > 2.4)
      continue
    bead.taken = true
    game.carried += 1
    game.best = Math.max(game.best, game.carried)
    game.strung = ago(now, game.takenAt) < 40 ? game.strung + 1 : 0
    game.takenAt = now
    playSound(simulation, 'bead-' + (1 + (game.strung % 8)), { volume: 0.45 })
  }
}

function fight(simulation: Play, now: number) {
  const { game } = simulation
  const { hero } = game
  const here = middleOf(hero)
  for (const crock of game.crocks) {
    if (crock.brokenAt >= 0) continue
    const place = middleOf(nodeAt(paths[crock.path]!, crock.s), 0.7)
    if (gap(place, here) < 1.3) clash(simulation, now, crock)
  }
  for (const lid of game.lids) {
    if (lid.brokenAt >= 0) continue
    if (gap(lidAt(lid, now), here) < 1.45) clash(simulation, now, lid)
  }
  for (const jar of game.jars) {
    if (jar.brokenAt >= 0) continue
    const { at } = nodeAt(paths[jar.path]!, jar.s)
    const falls = hero.path < 0 && hero.curled && gap({ ...at, y: at.y + 1.2 }, here) < 2
    if (!falls && (hero.path !== jar.path || Math.abs(jar.s - hero.s) > 1.7)) continue
    if (hero.curled || Math.abs(hero.speed) > 22) {
      smash(simulation, now, jar)
      game.carried += 5
      game.best = Math.max(game.best, game.carried)
    } else {
      const side = hero.s < jar.s ? -1 : 1
      hero.s = jar.s + side * 1.72
      if (hero.speed * side < 0) {
        if (Math.abs(hero.speed) > 4) cry(simulation, 'bump')
        hero.speed = side * Math.min(Math.abs(hero.speed) * 0.35, 4)
      }
    }
  }
}
function smash(simulation: Play, now: number, thing: { brokenAt: number }) {
  thing.brokenAt = now
  simulation.game.broken += 1
  cry(simulation, 'smash')
}
function clash(simulation: Play, now: number, thing: { brokenAt: number }) {
  const { game } = simulation
  const { hero } = game
  if (hero.curled) {
    smash(simulation, now, thing)
    if (hero.path >= 0) return
    // Bounce, and be ready to dart again.
    const darted = ago(now, hero.dartAt) < 30
    toss(hero, darted ? clamp(hero.vx, -12, 12) : hero.vx, darted ? 12.5 : Math.max(-hero.vy * 0.8, 10))
    hero.jumpedAt = now
    return
  }
  if (ago(now, hero.hurtAt) < mercy) return
  if (game.carried === 0) return loseEmber(simulation, now)
  game.spill = { at: now, x: hero.at.x, y: hero.at.y + 0.8, count: Math.min(game.carried, 22) }
  game.carried = 0
  hero.hurtAt = now
  toss(hero, -7 * hero.facing, 9)
  hero.dazed = 26
  cry(simulation, 'hurt')
  cry(simulation, 'spill')
}

function useCourse(simulation: Play, now: number) {
  const { game } = simulation
  const { hero } = game
  for (const { at, vx, vy } of bellows) {
    if (Math.abs(at.x - hero.at.x) > 1.3 || Math.abs(at.y - hero.at.y) > 1.1 || ago(now, hero.thrownAt) < 12) continue
    if (hero.path < 0 && hero.vy > 0) continue
    toss(hero, vx, vy)
    hero.curled = false
    hero.facing = 1
    hero.thrownAt = now
    cry(simulation, 'bellows')
  }
  for (const { path, s, long } of slicks)
    if (hero.path === path && hero.s > s && hero.s < s + long && hero.speed > -2 && hero.speed < 27) {
      hero.speed = 28
      cry(simulation, 'slick')
    }
  for (const [index, { x, path }] of lamps.entries())
    if (index > game.lamp && hero.at.x > x && (hero.path === path || hero.at.x < x + 8)) {
      game.lamp = index
      game.lampAt = now
      cry(simulation, 'lamp')
    }
}

function loseEmber(simulation: Play, now: number) {
  const { game } = simulation
  game.embers -= 1
  game.lostAt = now
  toss(game.hero, -3 * game.hero.facing, 13)
  game.hero.curled = false
  cry(simulation, 'lost')
}
/** She drops out of the picture, then starts again from the last lamp. */
function goBack(simulation: Play, now: number) {
  const { game } = simulation
  const { hero } = game
  hero.vy = Math.max(hero.vy - 0.5, -30)
  hero.at = { x: hero.at.x + hero.vx / 60, y: hero.at.y + hero.vy / 60, z: Math.min(hero.at.z + 0.05, 4) }
  if (ago(now, game.lostAt) < 75) return
  if (game.embers <= 0) return lose(simulation)
  const { path, s, x } = lamps[game.lamp]!
  game.hero = heroAt(path, s)
  game.hero.topped = toppedBefore(x)
  game.hero.hurtAt = now
  game.lostAt = -1
  game.crocks = setCrocks()
  game.lids = setLids()
  game.jars = setJars().map((jar, index) => Object.assign({}, jar, { brokenAt: game.jars[index]!.brokenAt }))
}

const homeTicks = 230
/** She rolls the last few metres by herself, stands up by the kiln's mouth and throws the ember in. */
function comeHome(simulation: Play, now: number) {
  const { game } = simulation
  const { hero } = game
  const share = ago(now, game.homeAt)
  const left = kiln.at.x + 0.4 - hero.at.x
  const step = clamp(left * 0.06, 0, 0.6)
  hero.curled = share < 40 || left > 0.6
  hero.facing = 1
  hero.at = { x: hero.at.x + step, y: kiln.at.y, z: hero.at.z * 0.9 }
  hero.stride += step / 4
  hero.speed = step * 60
  hero.up = { x: 0, y: 1, z: 0 }
  hero.way = { x: 1, y: 0, z: 0 }
  if (share === homeTicks) win(simulation)
}
