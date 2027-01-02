import { gameTick, playSound, random, signpost } from '@automataframework/core'
import { type Place, apart, tileAt, toward, wrap } from '../place.ts'
import { places } from '../places/index.ts'
import { travel } from './dream.ts'
import type { Play, Somebody } from './state.ts'
import { canStand, faceOf } from './walk.ts'

/** Metres in a tick, how far from home they stray, and how near Oti has to come before they turn to look. */
const ways: Partial<Record<Somebody['kind'], { pace: number; stray: number; sees: number }>> = {
  lampling: { pace: 0.017, stray: 3.4, sees: 2.6 },
  peg: { pace: 0.012, stray: 3, sees: 2.4 },
  watcher: { pace: 0.014, stray: 5, sees: 3.3 },
  hare: { pace: 0.024, stray: 3, sees: 4.2 },
}
export const startFolk = (): Somebody[] =>
  places.flatMap((place, index) =>
    place.folk.map(({ kind, x, z }) => ({
      kind,
      place: index,
      x,
      z,
      home: { x, z },
      face: 0,
      stride: 0,
      doing: 'stand' as const,
      until: 0,
      way: { x: 0, z: 0 },
    })),
  )

function lookAt(one: Somebody, x: number, z: number, wide: number) {
  one.face = faceOf(toward(one.x, x, wide), toward(one.z, z, wide))
}
/** Picks what to do next: stand about, or go a little way, homeward when they have strayed. */
function choose(simulation: Play, one: Somebody, wide: number, stray: number) {
  const now = gameTick(simulation)
  if (random(simulation) < 0.45)
    return Object.assign(one, { doing: 'stand', until: now + 60 + random(simulation) * 140 })
  const lost = apart(one, one.home, wide) > stray
  const [x, z] = lost
    ? [toward(one.x, one.home.x, wide), toward(one.z, one.home.z, wide)]
    : [random(simulation) * 2 - 1, random(simulation) * 2 - 1]
  const long = Math.sqrt(x * x + z * z) || 1
  return Object.assign(one, {
    doing: 'walk',
    until: now + 50 + random(simulation) * 110,
    way: { x: x / long, z: z / long },
  })
}

export function wander(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  let watched = false
  for (const one of game.folk) {
    if (one.place === game.place && one.kind === 'other-oti') {
      // The other one does what Oti does, the wrong way round.
      Object.assign(one, { face: (12 - game.face) % 8, stride: game.stride })
      continue
    }
    const way = ways[one.kind]
    if (one.place !== game.place || !way) continue
    const place = places[one.place]!
    const far = apart(one, game, place.wide)
    if (one.kind === 'hare' && far < way.sees && !game.trip && !atDoor(game, place)) {
      stalk(simulation, one, place, far)
      continue
    }
    if (far < way.sees) {
      // The keepers of the orchard take a sheet for one of their own ghosts.
      if (one.kind === 'watcher' && game.worn !== 'sheet') watched = true
      Object.assign(one, { doing: 'look', until: now + 50, stride: 0 })
      lookAt(one, game.x, game.z, place.wide)
      continue
    }
    if (now >= one.until) choose(simulation, one, place.wide, way.stray)
    if (one.doing !== 'walk') {
      one.stride = 0
      continue
    }
    const [x, z] = [one.x + one.way.x * way.pace, one.z + one.way.z * way.pace]
    const dry = !tileAt(place, x + one.way.x * 0.4, z + one.way.z * 0.4).water
    if (!dry || !canStand(place, x, z, tileAt(place, one.x, one.z).high, false, 0.2)) {
      one.until = now
      continue
    }
    one.x = wrap(x, place.wide)
    one.z = wrap(z, place.wide)
    one.face = faceOf(one.way.x, one.way.z)
    one.stride += way.pace
  }
  if (game.trip) return
  game.seen = watched ? game.seen + 1 : Math.max(0, game.seen - 2)
  if (game.seen === 1) playSound(simulation, 'watched')
  if (game.seen < 130) return
  game.seen = 0
  signpost(simulation, 'sentAway', now + 30, 220)
  travel(simulation, 'landing', { x: 23, z: 16.6, face: 0 }, 'caught')
}
/** The light over a door is enough to keep them off. */
const atDoor = (game: Play['game'], place: Place) =>
  place.spots.some((spot) => spot.does === 'door' && apart(spot, game, place.wide) < 2.6)
/** Dust hares creep up on whoever has no light, and run from whoever has one. */
function stalk(simulation: Play, one: Somebody, place: Place, far: number) {
  const { game } = simulation
  const lit = game.worn === 'lamp'
  const [dx, dz] = [toward(one.x, game.x, place.wide), toward(one.z, game.z, place.wide)]
  const pace = lit ? -0.05 : 0.026
  const [x, z] = [one.x + (dx / (far || 1)) * pace, one.z + (dz / (far || 1)) * pace]
  if (canStand(place, x, z, 0, false, 0.2)) Object.assign(one, { x: wrap(x, place.wide), z: wrap(z, place.wide) })
  one.stride += Math.abs(pace)
  one.face = lit ? faceOf(-dx, -dz) : faceOf(dx, dz)
  if (lit || far > 0.6) return
  signpost(simulation, 'tooDark', gameTick(simulation) + 30, 220)
  travel(simulation, 'landing', { x: 26, z: 21, face: 0 }, 'caught')
  Object.assign(one, one.home)
}
