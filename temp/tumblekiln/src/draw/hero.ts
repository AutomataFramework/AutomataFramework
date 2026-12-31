// Draws Saffi upright or curled, wherever the path or the air has put her.
import { type Renderer, type Vector3D, clamp, gameTick, ticksPerSecond } from '@automataframework/core'
import { drawFigure, registerFigure } from '@automataframework/3d'
import { compose, multiply } from '@automataframework/3d/scene'
import { place3D, turn3D } from '../course.ts'
import { type Doing, poseSaffi } from '../figures/pose.ts'
import { ballJoints, ballMesh, ballSize, joints, saffiMesh } from '../figures/saffi.ts'
import { about, flatten, framed, rigOf, unit } from '../figures/shape.ts'
import { type PlayView, ago } from '../rules/state.ts'
import { homecoming } from '../things.ts'

const made = new WeakSet<object>()
const heroSize = 1.5
const rolledSize = 1.3
const none = { x: 0, y: 0, z: 0 }

/** What her body does, read from the rules. */
function doing(game: PlayView['game'], now: number): Doing {
  const { hero, homeAt } = game
  const seconds = now / ticksPerSecond
  const flying = hero.path < 0
  const pace = flying ? Math.abs(hero.vx) : hero.speed * hero.facing
  const squash = clamp(1 - ago(now, hero.landedAt) / 11) * (Math.abs(hero.speed) < 12 ? 1 : 0.4)
  const base = { pace, stride: hero.stride * hero.facing, seconds, squash, climb: flying ? hero.vy : 0 }
  if (homeAt >= 0) {
    const since = now - homeAt
    const toss = clamp((since - homecoming.throws + 5) / 9)
    const wind = clamp((since - homecoming.winds) / 16) - toss
    if (since < homecoming.winds) return { ...base, kind: hero.speed > 0.5 ? 'skid' : 'stand', pace: 0 }
    if (since < homecoming.lands) return { ...base, kind: 'throw', pace: 0, wind, toss }
    return { ...base, kind: 'cheer', pace: 0 }
  }
  if (game.lostAt >= 0 || (flying && hero.dazed > 0)) return { ...base, kind: 'hurt' }
  if (flying) return { ...base, kind: hero.vy > 2 && ago(now, hero.thrownAt) < 90 ? 'rise' : 'fall' }
  if (hero.braking) return { ...base, kind: 'skid' }
  return { ...base, kind: Math.abs(hero.speed) > 0.6 ? 'run' : 'stand' }
}

/** Where she is drawn: on the path, less what is left of a sideways landing. */
export const shownAt = (hero: Pick<PlayView['game']['hero'], 'at' | 'aside' | 'up'>, up: Vector3D = none, lift = 0) =>
  place3D(
    hero.at.x + up.x * lift,
    hero.at.y + up.y * lift,
    // Upside down she keeps to the near edge, where her feet meet the rim that can be seen.
    hero.at.z + hero.aside + up.z * lift + clamp(1 - hero.up.y, 0, 1.4) * 0.5,
  )

export function drawHero(simulation: PlayView, renderer: Renderer) {
  if (!made.has(renderer)) {
    made.add(renderer)
    registerFigure(renderer, 'saffi', saffiMesh(), rigOf(joints))
    registerFigure(renderer, 'saffi-ball', ballMesh(), rigOf(ballJoints))
  }
  const { game } = simulation
  const { hero } = game
  const now = gameTick(simulation)
  // She flickers while nothing can hurt her.
  if (ago(now, hero.hurtAt) < 110 && ago(now, hero.hurtAt) > 26 && now % 8 < 3) return
  const up = unit(turn3D(hero.at.x, hero.up))
  const right = unit(turn3D(hero.at.x, hero.way))
  if (hero.curled || hero.wound > 0) {
    const pop = 1 + 0.1 * clamp(1 - ago(now, hero.dartAt) / 8)
    const spin = hero.wound > 0 ? now * (0.5 + hero.wound * 0.35) * hero.facing : hero.stride * Math.PI * 2
    const root = multiply(
      framed(shownAt(hero, hero.up, ballSize * rolledSize + 0.04), right, up, rolledSize * pop),
      compose(none, about('z', -spin)),
    )
    drawFigure(renderer, 'saffi-ball', flatten([root]), { owner: 701 })
    return
  }
  // Turning round goes past the camera, and she always shows it a little of her face.
  const throwing = game.homeAt >= 0 && now - game.homeAt < homecoming.lands
  const yaw = throwing ? 0.25 : -0.3 - (Math.PI - 0.6) * ((1 - hero.turn) / 2)
  const root = multiply(framed(shownAt(hero, hero.up, 0.1), right, up, heroSize), compose(none, about('y', yaw)))
  drawFigure(renderer, 'saffi', flatten(poseSaffi(doing(game, now)).map((matrix) => multiply(root, matrix))), {
    owner: 700,
  })
}
