// What Oti can do besides walk: go through doors, pick keepsakes up, put them on, wake up and bring the morning.
import { checkpoint, fade, gameTick, hint, notice, playSound, signpost, wasPressed, win } from '@automataframework/core'
import { type Keepsake, type PlaceId, type Spot, apart, tileAt, toward, wrap } from '../place.ts'
import { placeOf, places } from '../places/index.ts'
import type { Night, Play } from './state.ts'

/** Places stand this far apart in the solid world. */
export const spread = 400
export const all: readonly Keepsake[] = ['lamp', 'sheet', 'stilts', 'thimble', 'bell']
const [out, hold] = [26, 14]

export function travel(simulation: Play, to: PlaceId, at: { x: number; z: number; face: number }, sound: string) {
  const now = gameTick(simulation)
  Object.assign(simulation.game, { trip: { place: placeOf(to), ...at, at: now + out }, stride: 0 })
  fade(simulation, now, out, hold, 34)
  playSound(simulation, sound)
}
const wake = (simulation: Play) => travel(simulation, 'room', { x: 18.6, z: 19.6, face: 2 }, 'wake')

/** What a spot offers now: the word on its button, or why it does nothing. */
function offer(game: Night, spot: Spot): { label: string; open: boolean } | undefined {
  if (spot.does === 'find') return game.found.includes(spot.keep) ? undefined : { label: 'take', open: true }
  if (spot.does === 'bed') return { label: 'sleep', open: !game.morning }
  if (spot.does === 'out') return { label: 'goOut', open: game.morning }
  if (spot.does === 'door') return { label: 'open', open: !spot.small || game.worn === 'thimble' }
  return { label: game.found.length > game.given.length ? 'give' : 'bowl', open: game.found.length > game.given.length }
}
const refusals: Partial<Record<Spot['does'], string>> = {
  door: 'tooSmall',
  bed: 'notSleepy',
  out: 'stillNight',
  bowl: 'bowlEmpty',
}

function use(simulation: Play, spot: Spot) {
  const { game } = simulation
  const now = gameTick(simulation)
  if (spot.does === 'door') return travel(simulation, spot.to, spot.at, 'door')
  if (spot.does === 'bed') return travel(simulation, 'landing', { x: 20, z: 24, face: 4 }, 'sleep')
  if (spot.does === 'out') return win(simulation)
  if (spot.does === 'find') {
    game.found.push(spot.keep)
    game.worn = spot.keep
    game.changed = now
    playSound(simulation, 'found')
    signpost(simulation, spot.keep + 'Found', now, 260)
    return checkpoint(simulation)
  }
  game.given = [...game.found]
  playSound(simulation, 'give')
  if (game.given.length < all.length) return notice(simulation, 'given', { count: game.given.length })
  game.morning = true
  game.worn = 'plain'
  signpost(simulation, 'morningComes', now + 60, 240)
  return travel(simulation, 'room', { x: 18.6, z: 19.6, face: 0 }, 'morning')
}

/** Puts the next keepsake on, or takes the last one off. Anyone can see which, so no words are needed. */
function change(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  const wardrobe = ['plain', ...game.found]
  const worn = wardrobe[(wardrobe.indexOf(game.worn) + 1) % wardrobe.length]!
  if (worn === game.worn) return notice(simulation, 'nothingYet')
  if (tileAt(places[game.place]!, game.x, game.z).water === 'deep') return notice(simulation, 'tooDeep')
  Object.assign(game, { worn, changed: now })
  playSound(simulation, 'change')
}

export function dream(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  if (game.trip) {
    if (now < game.trip.at) return
    const { place, x, z, face } = game.trip
    const { wide } = places[place]!
    Object.assign(game, {
      place,
      x: wrap(x, wide),
      z: wrap(z, wide),
      face,
      rings: [],
      behind: { x: 0, z: 0 },
      turn: 0,
      yaw: 0,
      stride: 0,
      seen: 0,
      trip: undefined,
    })
    game.high = tileAt(places[place]!, x, z).high
    checkpoint(simulation)
    return
  }
  const place = places[game.place]!
  if (now === 20 && game.place === placeOf('room')) signpost(simulation, 'bedCalls', now, 300)
  const near = place.spots
    .map((spot) => ({ spot, far: apart(spot, game, place.wide) }))
    .filter(({ spot, far }) => far < 1.15 && offer(game, spot))
    .toSorted((a, b) => a.far - b.far)[0]?.spot
  if (near) {
    const { label, open } = offer(game, near)!
    const high =
      near.does === 'door' ? (near.small ? 1 : 2.7) : near.does === 'bowl' ? 1.5 : near.does === 'out' ? 2.5 : 1.3
    hint(simulation, {
      label,
      at: {
        x: game.place * spread + game.x + toward(game.x, near.x, place.wide),
        y: tileAt(place, near.x, near.z).high + high,
        z: game.z + toward(game.z, near.z, place.wide),
      },
    })
    if (wasPressed(simulation, 'act')) {
      if (open) return use(simulation, near)
      playSound(simulation, 'no')
      signpost(simulation, refusals[near.does]!, now, 170)
    }
  }
  if (wasPressed(simulation, 'change')) change(simulation)
  if (!wasPressed(simulation, 'pinch')) return
  if (game.place === placeOf('room')) return notice(simulation, 'awake')
  wake(simulation)
}
