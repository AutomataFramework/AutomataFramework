import {
  type Vector3D,
  gameTick,
  length3D,
  playSound,
  secondsFromTicks,
  ticksFromSeconds,
} from '@automataframework/core'
import { worldQuery3D } from '@automataframework/physics'
import { type NavigationRoutes, hears, steer, walkerFor } from '@automataframework/worlds'
import { type Listener, type Mood, type Noise, type Play, at, flatDistance, listenerPlaces } from './things.ts'

const speeds: Record<Mood, number> = {
  stone: 0,
  patrol: 1.25,
  search: 2,
  listen: 0,
  chase: 3.4,
}
const listens = ticksFromSeconds(2.6)
const wakes = ticksFromSeconds(4)
const pauses = ticksFromSeconds(0.7)
/** Two sounds this close together tell it that something is walking. */
const suspicion = ticksFromSeconds(1.4)
const sharper = 1.25
export const reach = 0.85
const openMesh = { version: 0, closed: {} }

export const rounds: Record<string, readonly Vector3D[]> = {
  'listener-1': [
    at(-7.4, 0, -4.4),
    at(-2, 0.3, -7.6),
    at(6.8, 0.3, -7.4),
    at(6.6, 0, -4.2),
    at(2.6, 0, 0.4),
    at(-0.4, 0, 3.2),
    at(-7.6, 0, 1.2),
    at(-10.5, 0.3, -1),
    at(-10.5, 0.3, -6.6),
    at(-7, 0, -3),
  ],
  'listener-2': [at(7.6, 0, 4.6), at(7, 0, -1.6), at(0, 0, -4), at(-7.4, 0, 0), at(-7.6, 0, 4.4), at(0, 0, 4.6)],
}

export const newListeners = (): Listener[] =>
  listenerPlaces.map(({ id, position3D, mood }) => ({
    id,
    position3D: { ...position3D },
    feet3D: { ...position3D },
    facing3D: at(0, 0, -1),
    velocity3D: at(0, 0, 0),
    mood,
    still: 0,
    leg: 0,
    heardAt: -suspicion * 2,
    walked: 0,
  }))

/** A sound can come from where nothing can stand, such as a flower bed. Go to the nearest floor beside it. */
export function walkTowards(listener: Listener, routes: NavigationRoutes, goal: Vector3D) {
  const { moveTo } = walkerFor(listener, routes, openMesh, 1)
  for (const radius of [0, 0.7, 1.4, 2.1])
    for (let side = 0; side < (radius ? 8 : 1); side += 1) {
      const angle = (side * Math.PI) / 4
      const near = at(goal.x + Math.cos(angle) * radius, Math.min(goal.y, 0.3), goal.z + Math.sin(angle) * radius)
      if (moveTo(near) === 'complete') return true
    }
  return false
}

function heed(simulation: Play, listener: Listener, noise: Noise, routes: NavigationRoutes) {
  const tick = gameTick(simulation)
  const steps = noise.kind === 'step' && tick - listener.heardAt < suspicion && tick !== listener.heardAt
  listener.heardAt = tick
  if (!walkTowards(listener, routes, noise.position3D)) return
  const before = listener.mood
  listener.mood = steps || before === 'chase' ? 'chase' : 'search'
  listener.still = 0
  if (before === listener.mood || before === 'search') {
    if (listener.mood !== 'chase' || before === 'chase') return
  }
  if (listener.mood === 'chase') simulation.game.alarms += 1
  playSound(simulation, listener.mood === 'chase' ? 'alarm' : 'notice', {
    position3D: listener.feet3D,
  })
}

/** It is blind. All it knows is what reaches its ear on this tick. */
export function listen(routes: NavigationRoutes) {
  return (simulation: Play) => {
    const { game } = simulation
    const tick = gameTick(simulation)
    const fresh = game.noises.filter((noise) => noise.tick === tick)
    if (!fresh.length || game.caughtAt >= 0) return
    const skip = ['player', ...game.thrown.map(({ id }) => id)]
    const query = worldQuery3D(simulation)
    const walls = {
      sight: (from: Vector3D, to: Vector3D) => query.sight(from, to, { skip }),
    }
    for (const listener of game.listeners) {
      if (listener.mood === 'stone') continue
      const { x, y, z } = listener.feet3D
      const sharp = listener.mood === 'listen' ? sharper : 1
      const loudest = fresh
        .filter(({ position3D, loudness }) =>
          hears(walls, at(x, y + 1.5, z), { ...position3D, y: position3D.y + 0.5 }, loudness * sharp),
        )
        .toSorted((one, two) => two.loudness - one.loudness)[0]
      if (loudest) heed(simulation, listener, loudest, routes)
    }
  }
}

function decide(listener: Listener, routes: NavigationRoutes) {
  if (listener.still > 0) {
    listener.still -= 1
    return
  }
  if (listener.navigation && listener.navigation.index < listener.navigation.steps.length) return
  if (listener.mood === 'search' || listener.mood === 'chase') {
    listener.mood = 'listen'
    listener.still = listens
    return
  }
  const legs = rounds[listener.id]!
  listener.mood = 'patrol'
  walkerFor(listener, routes, openMesh, 1).moveTo(legs[listener.leg % legs.length]!)
  listener.leg += 1
  listener.still = pauses
}

export function moveListeners(routes: NavigationRoutes) {
  return (simulation: Play) => {
    const { game } = simulation
    const awake = game.listeners.filter(({ mood }) => mood !== 'stone')
    if (game.caughtAt >= 0) return
    for (const listener of awake) decide(listener, routes)
    const walkers = awake.map((listener) =>
      walkerFor(listener, routes, openMesh, listener.still > 0 ? 0 : speeds[listener.mood]),
    )
    const chosen = steer(
      walkers.map((walker, index) => walker.wish(awake[index]!.id, 0.45, awake[index]!.velocity3D)),
      [],
      secondsFromTicks(1),
    )
    const query = worldQuery3D(simulation)
    for (const [index, listener] of awake.entries()) {
      const before = { ...listener.position3D }
      const velocity = chosen[index]!
      walkers[index]!.tick(() => {}, length3D(velocity) > 0 ? velocity : undefined)
      const { x, y, z } = listener.position3D
      const step = flatDistance(before, listener.position3D)
      listener.velocity3D = at((x - before.x) * 60, 0, (z - before.z) * 60)
      listener.walked += step
      const skip = ['player', ...game.thrown.map(({ id }) => id)]
      listener.feet3D = at(x, query.ground(at(x, y + 0.6, z), 1.5, { skip })?.position3D.y ?? y, z)
    }
  }
}

export function wake(simulation: Play, id: string) {
  const listener = simulation.game.listeners.find((one) => one.id === id)
  if (!listener || listener.mood !== 'stone') return
  listener.mood = 'patrol'
  listener.still = wakes
  playSound(simulation, 'wake', { position3D: listener.feet3D })
}

export function catchPlayer(simulation: Play) {
  const { game } = simulation
  if (game.caughtAt >= 0) return
  const { feet3D } = game
  const caught = game.listeners.some(
    ({ mood, feet3D: place }) =>
      mood !== 'stone' && flatDistance(place, feet3D) < reach && Math.abs(place.y - feet3D.y) < 1,
  )
  if (!caught) return
  game.caughtAt = gameTick(simulation)
  playSound(simulation, 'caught')
}
