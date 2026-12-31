import { clampLength2D, cosine, gameTick, playSound, sine, stick } from '@automataframework/core'
import { type Place, apart, tileAt, toward, wrap } from '../place.ts'
import { places } from '../places/index.ts'
import type { Night, Play } from './state.ts'

const speed = 3.1 / 60
const body = 0.24
/** The highest step that legs manage. */
const step = 0.62

/** The nearest of the eight ways for a push. */
export function faceOf(x: number, z: number) {
  const [ax, az] = [Math.abs(x), Math.abs(z)]
  if (ax > az * 2.4) return x > 0 ? 2 : 6
  if (az > ax * 2.4) return z > 0 ? 0 : 4
  if (z > 0) return x > 0 ? 1 : 7
  return x > 0 ? 3 : 5
}
/** Whether somebody whose feet are at `high` can stand there. */
export function canStand(place: Place, x: number, z: number, high: number, deep: boolean, size = body) {
  for (const [dx, dz] of [
    [-size, -size],
    [size, -size],
    [-size, size],
    [size, size],
  ] as const) {
    const tile = tileAt(place, x + dx, z + dz)
    if (tile.gone) return false
    if (tile.water === 'deep' && !deep) return false
    if (tile.high - high > step) return false
  }
  for (const block of place.blocks)
    if (
      Math.abs(toward(block.x, x, place.wide)) < block.wide / 2 + size &&
      Math.abs(toward(block.z, z, place.wide)) < block.deep / 2 + size
    )
      return false
  return place.props.every((prop) => !prop.solid || apart(prop, { x, z }, place.wide) > prop.solid + size)
}

/** Round things turn a walk aside, so nobody sticks on a post. */
function aside(place: Place, x: number, z: number) {
  for (const { x: px, z: pz, solid } of place.props) {
    if (!solid) continue
    const [dx, dz] = [toward(px, x, place.wide), toward(pz, z, place.wide)]
    const far = Math.sqrt(dx * dx + dz * dz)
    const least = solid + body + 0.002
    if (far >= least) continue
    // Dead centre there is no side to go to, so it leaves a little to the right.
    const [ox, oz] = far < 0.01 ? [1, 0] : [dx / far, dz / far]
    x += ox * (least - far) + oz * 0.004
    z += oz * (least - far) - ox * 0.004
  }
  return [x, z] as const
}
function move(game: Night, place: Place, dx: number, dz: number) {
  const stilts = game.worn === 'stilts'
  const fits = (x: number, z: number) => canStand(place, x, z, game.high, stilts)
  const [x, z] = aside(place, game.x + dx, game.z + dz)
  // Along a wall the push that is still free goes on.
  if (fits(x, z)) Object.assign(game, { x, z })
  else if (fits(x, game.z)) game.x = x
  else if (fits(game.x, z)) game.z = z
  else return false
  game.x = wrap(game.x, place.wide)
  game.z = wrap(game.z, place.wide)
  return true
}

export function walk(simulation: Play) {
  const { game } = simulation
  if (game.trip) return
  const place = places[game.place]!
  const now = gameTick(simulation)
  const [x, y] = stick(simulation, 'move')
  // Up on the stick is away from the camera, wherever it stands.
  const [sin, cos] = [sine(game.yaw), cosine(game.yaw)]
  const push = clampLength2D({ x: x * cos + y * sin, y: y * cos - x * sin }, 1)
  const pace = Math.sqrt(push.x * push.x + push.y * push.y)
  const quick =
    speed *
    (game.worn === 'stilts' ? 1.25 : game.worn === 'thimble' ? 0.8 : 1) *
    (game.wading && game.worn !== 'stilts' ? 0.72 : 1)
  if (pace > 0.15) {
    game.face = faceOf(push.x, push.y)
    if (move(game, place, push.x * quick, push.y * quick)) {
      const foot = Math.floor(game.stride / 0.6)
      game.stride += quick * pace
      if (Math.floor(game.stride / 0.6) !== foot)
        playSound(simulation, game.wading ? 'wade' : 'step', { volume: game.wading ? 0.5 : 0.3 })
    }
  } else game.stride = 0
  const tile = tileAt(place, game.x, game.z)
  game.wading = !!tile.water
  game.high += (tile.high - game.high) * 0.24
  if (tile.water && now % (game.stride ? 18 : 70) === 0) game.rings.push({ x: game.x, z: game.z, at: now })
  game.rings = game.rings.filter(({ at }) => now - at < 60)
  // The camera is a little late, and it looks a little ahead.
  game.behind.x += (push.x * 0.9 - game.behind.x) * 0.035
  game.behind.z += (push.y * 0.9 - game.behind.z) * 0.035
}
