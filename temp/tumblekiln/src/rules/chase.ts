// A side-on camera. It works in path space, so it leads, lifts and pulls back on the 2D line, then bends with the course.
import { type Vector3D, clamp, gameTick, lerp } from '@automataframework/core'
import { nodeAt, paths, place3D } from '../course.ts'
import { homecoming, kiln } from '../things.ts'
import { type Hero, type Play, type PlayView, ago } from './state.ts'

export type Eye = {
  /** What it looks at, in path space. */
  x: number
  y: number
  /** How far away it stands, and how far it leads the hero. */
  far: number
  lead: number
  /** 0 at a run, 1 flat out. */
  rush: number
  /** 1 while a loop holds the camera. */
  ring: number
}
const usual = 15.5
/** How many radii away it stands from a loop. */
export const loopView = 4
export const firstEye = ({ x, y }: Vector3D): Eye => ({ x: x + 2, y: y + 2, far: usual, lead: 2, rush: 0, ring: 0 })

/** The height of the high road under her or of the ridge at an x, or of the next stretch when there is a gap there. */
function groundAt(x: number, y: number) {
  for (const { kind, nodes } of paths)
    if (kind === 'high' && nodes[0]!.at.x <= x && nodes.at(-1)!.at.x >= x && nodes[0]!.at.y < y + 4)
      return nodes[0]!.at.y
  for (const { kind, nodes } of paths)
    if (kind === 'ridge' && nodes.at(-1)!.at.x >= x) return nodes.find(({ at }) => at.x >= x)!.at.y
  return paths.findLast(({ kind }) => kind === 'ridge')!.nodes.at(-1)!.at.y
}
/** The loop she is in or about to enter. */
function loopNear({ path, s }: Hero) {
  return path < 0 ? undefined : paths[path]!.loops.find(({ from, to }) => s > from - 13 && s < to + 3)
}

export function chase(simulation: Play) {
  const { game } = simulation
  const { eye, hero } = game
  if (game.lostAt >= 0) return
  const flying = hero.path < 0
  const vx = flying ? hero.vx : hero.way.x * hero.speed
  const pace = flying ? Math.sqrt(hero.vx * hero.vx + hero.vy * hero.vy) : Math.abs(hero.speed)
  eye.rush = lerp(eye.rush, clamp((pace - 12) / 20), 0.045)
  const loop = loopNear(hero)
  const twist = !flying && paths[hero.path]!.twists.some(({ from, to }) => hero.s > from - 8 && hero.s < to + 4)
  const home = game.homeAt >= 0
  const since = ago(gameTick(simulation), game.homeAt)
  let far = usual + eye.rush * 5 + (twist ? 1.5 : 0)
  let x = hero.at.x
  let y = hero.at.y + 1.7
  if (loop) {
    far = Math.max(far, loop.radius * loopView)
    x = lerp(x, loop.x, 0.45)
    y = lerp(y, loop.y + loop.radius * 0.96, 0.85)
  } else if (!flying) {
    // Look down a long slope before she is on it.
    const ahead = nodeAt(paths[hero.path]!, hero.s + clamp(vx * 0.5, -8, 16)).at.y
    y += clamp((ahead - hero.at.y) * 0.55, -5, 3)
    // Near the end of a road it steps back, so that the far side is seen before she leaves this one.
    const end = paths[hero.path]!.length - hero.s
    if (vx > 4 && end < 30 && paths[hero.path]!.name !== 'kiln yard') {
      const drop = hero.at.y - groundAt(hero.at.x + end + 14, hero.at.y)
      far += clamp(1 - end / 30) * clamp(6 + drop * 0.4, 4, 13)
      y -= clamp(1 - end / 30) * clamp(drop * 0.3, 0, 5)
    }
  } else {
    // In the air it looks down to where she will land, and steps back to fit both in.
    const drop = hero.at.y - groundAt(hero.at.x + clamp(vx * 0.8, -14, 18), hero.at.y)
    y += clamp(hero.vy * 0.06, -1.5, 0.8) - clamp(drop * 0.42, 0, 7)
    far += clamp(drop - 4, 0, 14) * 0.6
    // On a long leap the far edge comes into the picture well before she does.
    const edge = paths.find(({ kind, nodes }) => kind === 'ridge' && nodes[0]!.at.x > hero.at.x)?.nodes[0]!.at
    if (edge && vx > 16 && edge.x - hero.at.x < 48) {
      far = Math.max(far, (edge.x - hero.at.x + 8) * 1.15, (hero.at.y - edge.y + 7) * 1.75)
      y = Math.min(y, lerp(hero.at.y, edge.y, 0.46))
    }
  }
  if (home) {
    // Close on her for the throw, then back until the whole kiln fits under the winning card.
    const wide = since > homecoming.lands + 16
    far = wide ? 30 : 11.5
    x = kiln.at.x + (wide ? 2.4 : 2.6)
    y = kiln.at.y + (wide ? 8.2 : 2.5)
  }
  const most = flying ? 13 : 9.5
  eye.lead = lerp(eye.lead, home || loop ? 0 : clamp(vx * 0.36, -5, most), loop || home ? 0.08 : 0.035)
  eye.ring = lerp(eye.ring, loop ? 1 : 0, 0.06)
  // A respawn is a cut, not a swoop.
  const cut = Math.abs(eye.x - hero.at.x) > 45
  eye.far = cut ? far : lerp(eye.far, far, home ? 0.055 : 0.04)
  eye.x = cut ? x : lerp(eye.x, x + eye.lead, home ? 0.07 : 0.2)
  eye.y = cut ? y : lerp(eye.y, y, home ? 0.07 : flying ? 0.1 : 0.12)
  // However fast she falls, she stays in the picture.
  const reach = eye.far * 0.27 - 2.2
  if (!home) eye.y = clamp(eye.y, hero.at.y - reach + 0.8, hero.at.y + reach + 1)
}

export type Glimpse = Pick<PlayView['game'], 'eye'>
/** The shape the lens is measured against. A taller screen shows the same width, with more above and below. */
const shape = 16 / 9
export function lens({ eye }: Glimpse, aspect: number, calm: boolean) {
  const fieldOfView = 34 + (calm ? 0 : eye.rush * 5)
  // Upright, it comes closer, or she would be a speck.
  const far =
    (calm ? Math.max(usual, eye.far * 0.92) : eye.far) * lerp(clamp(0.42 + aspect * 0.3, 0.56, 0.94), 0.94, eye.ring)
  const half = far * Math.tan((fieldOfView * Math.PI) / 360)
  const most = half * Math.max(aspect, shape) * 0.55
  const x = eye.x - eye.lead + clamp(eye.lead, -most, most)
  // And it looks higher, or the cliff would fill half the picture.
  const y = eye.y + half * Math.max(shape / aspect - 1, 0) * 0.3
  return {
    // From behind and a little above, so the course ahead opens up and its top can be seen.
    position3D: place3D(x - far * 0.14, y + far * 0.115 + 0.3, far),
    target3D: place3D(x, y, 0),
    fieldOfView,
    near: 0.5,
    far: 9000,
  }
}
