// The parts of the house that move: doors, gates, plates, the cart and the dial.
import {
  type Vector3D,
  clamp,
  gameTick,
  playSound,
  secondsFromTicks,
  stick,
  ticksFromSeconds,
  win,
} from '@automataframework/core'
import { moveDirection } from '@automataframework/3d/scene'
import { addBody3D, moveBodyTo3D, removeBody3D } from '@automataframework/physics'
import { at, beamHeight, cell, doorHeight, doors, doorways, flowers, plates, rail } from './plan.ts'
import { type Play, flatDistance } from './state.ts'

/** A door drinks light for this long before it wakes. */
export const wakeTicks = ticksFromSeconds(0.9)
const doorOpens = 1 / ticksFromSeconds(2.6)
const gateMoves = 1 / ticksFromSeconds(0.9)
/** The bars let a person through from here on. */
const passable = 0.7
/** How long the dial turns before the last screen. */
const noonTicks = ticksFromSeconds(8.5)
const cartSize = { long: 0.8, high: 0.5, wide: 0.66 }

const doorBody = (id: string) => 'door-' + id
const gateBody = (id: string) => 'gate-' + id

export function putDoor(simulation: Play, id: 'court' | 'dome') {
  const { west, east, north, south } = doorways[id]
  addBody3D(
    simulation,
    doorBody(id),
    {
      type: 'static',
      shapes: [{ shape: 'box', size3D: at(east - west, doorHeight, 0.2) }],
    },
    at((west + east) / 2, doorHeight / 2, (north + south) / 2),
  )
}

export function putGate(simulation: Play, id: string, { x, z }: Vector3D) {
  addBody3D(
    simulation,
    gateBody(id),
    {
      type: 'static',
      shapes: [{ shape: 'box', layer: 'gate', size3D: at(0.12, 2.3, 1.5) }],
    },
    at(x, 1.15, z),
  )
}

export function putCart(simulation: Play, x: number) {
  const { long, high, wide } = cartSize
  addBody3D(
    simulation,
    'cart',
    {
      type: 'kinematic',
      movedBy: 'position',
      shapes: [{ shape: 'box', layer: 'props', size3D: at(long, high * 2, wide) }],
    },
    at(x, high, rail.z),
  )
}

export function openDoors(simulation: Play) {
  for (const [index, door] of simulation.game.doors.entries()) {
    const { x, z } = doors[index]!
    const place = at(x, beamHeight, z)
    if (!door.woken) {
      if (door.lit === 1) playSound(simulation, 'charge', { position3D: place, volume: 0.8 })
      if (door.lit < wakeTicks) continue
      door.woken = true
      playSound(simulation, 'door', {
        position3D: place,
        volume: 1,
        reach: { near: 4, far: 30 },
      })
    }
    const before = door.open
    door.open = Math.min(1, door.open + doorOpens)
    if (before < 0.6 && door.open >= 0.6) removeBody3D(simulation, doorBody(door.id))
  }
}

export function weighPlates(simulation: Play) {
  const { game } = simulation
  for (const [index, gate] of game.gates.entries()) {
    const { position3D, gate: way } = plates[index]!
    const onPlate = (place: Vector3D, radius: number) => flatDistance(place, position3D) < radius && place.y < 0.12
    const pressed =
      onPlate(game.feet3D, 0.5) ||
      game.things.some(
        ({ id, kind, position3D: place }) => kind === 'stone' && id !== game.held && onPlate(place, 0.36),
      )
    if (pressed !== gate.pressed)
      playSound(simulation, pressed ? 'plate-down' : 'plate-up', {
        position3D,
        volume: 0.8,
      })
    gate.pressed = pressed
    gate.sunk += ((pressed ? 1 : 0) - gate.sunk) * 0.2
    // The bars wait for anyone who stands under them.
    const blocked = flatDistance(game.feet3D, way) < 0.95
    const before = gate.open
    gate.open = clamp(gate.open + (pressed ? gateMoves : blocked ? 0 : -gateMoves))
    if ((before === 0 && gate.open > 0) || (before === 1 && gate.open < 1))
      playSound(simulation, 'bars', {
        position3D: { ...way, y: 1.2 },
        volume: 0.8,
      })
    if (before < passable && gate.open >= passable) removeBody3D(simulation, gateBody(gate.id))
    if (before >= passable && gate.open < passable) putGate(simulation, gate.id, way)
  }
}

/** Walking into the end of the cart rolls it. Let go and it settles over the nearest sleeper. */
export function rollCart(simulation: Play) {
  const { game } = simulation
  const { cart, feet3D } = game
  const [x, y] = stick(simulation, 'move')
  const wish = game.held ? 0 : moveDirection({ x, y }, game.camera.yaw).x
  const side = Math.sign(cart.x - feet3D.x)
  const touching =
    Math.abs(feet3D.x - cart.x) < cartSize.long / 2 + 0.48 && Math.abs(feet3D.z - rail.z) < cartSize.wide / 2 + 0.12
  const pushing = touching && wish * side > 0.35
  const home = Math.round(cart.x / cell) * cell
  const wanted = pushing ? side * 1.15 : clamp((home - cart.x) * 5, -0.5, 0.5)
  cart.speed += (wanted - cart.speed) * 0.18
  const before = cart.x
  cart.x = clamp(cart.x + cart.speed / 60, rail.west, rail.east)
  if (cart.x === before) cart.speed = 0
  moveBodyTo3D(simulation, 'cart', at(cart.x, cartSize.high, rail.z))
  if (gameTick(simulation) % 6 === 0)
    playSound(simulation, 'roll', {
      loop: true,
      position3D: at(cart.x, 0.2, rail.z),
      volume: Math.min(0.9, Math.abs(cart.speed)),
    })
}

/** Both flowers have to hold the light together. */
export function wakeDial(simulation: Play) {
  const { game } = simulation
  const tick = gameTick(simulation)
  if (game.noonAt < 0) {
    game.seconds = Math.floor(secondsFromTicks(tick))
    for (const [index, { lit }] of game.flowers.entries())
      if (lit === 1)
        playSound(simulation, 'charge', {
          position3D: flowers[index]!.position3D,
          volume: 0.9,
        })
    if (!game.flowers.every(({ lit }) => lit >= 60)) return
    game.noonAt = tick
    playSound(simulation, 'noon', { volume: 1 })
  }
  if (tick - game.noonAt >= noonTicks) win(simulation)
}
