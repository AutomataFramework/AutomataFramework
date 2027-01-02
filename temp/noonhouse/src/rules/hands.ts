import { type Vector3D, dot, normalize3D, playSound, subtract3D, wasPressed } from '@automataframework/core'
import { moveDirection } from '@automataframework/3d/scene'
import { addBody3D, bodyPosition3D, removeBody3D, worldQuery3D } from '@automataframework/physics'
import { snap, standable } from './floor.ts'
import { type Kind, at, beamHeight, cell, plates } from './plan.ts'
import { type Aim, type Play, type Thing, flatDistance, heldThing } from './state.ts'

const arm = 1.9
export const stoneSize = 0.56
const bodyOf = ({ id }: Thing) => 'thing-' + id
/** The height you look at to take hold of each thing. */
const grips: Record<Kind, number> = {
  mirror: 1.05,
  stone: 0.3,
  prism: 1.05,
}

/** A stone falls and rests like any heavy thing. The stands are light, so they are fixed where they are put. */
export function putBody(simulation: Play, thing: Thing) {
  const { x, z } = thing.position3D
  if (thing.kind === 'stone')
    addBody3D(
      simulation,
      bodyOf(thing),
      {
        type: 'rigidbody',
        lockRotation: true,
        shapes: [
          {
            shape: 'box',
            layer: 'props',
            size3D: at(stoneSize, stoneSize, stoneSize),
            density: 2400,
            friction: 1.4,
          },
        ],
      },
      at(x, thing.position3D.y + stoneSize / 2 + 0.01, z),
    )
  else
    addBody3D(
      simulation,
      bodyOf(thing),
      {
        type: 'static',
        shapes: [{ shape: 'box', layer: 'props', size3D: at(0.34, 1.5, 0.34) }],
      },
      at(x, 0.75, z),
    )
}

/** Keeps each stone where its body has come to rest. */
export function settleStones(simulation: Play) {
  const { things, held } = simulation.game
  for (const thing of things) {
    if (thing.kind !== 'stone' || thing.id === held) continue
    const { x, y, z } = bodyPosition3D(simulation, bodyOf(thing))
    thing.position3D = at(x, y - stoneSize / 2, z)
  }
}

const eyeOf = ({ game }: Play): Vector3D => ({
  ...game.feet3D,
  y: game.feet3D.y + 1.6,
})

/** The thing nearest the middle of the view, within an arm's length. */
export function reachOut(simulation: Play) {
  const { game } = simulation
  game.near = null
  if (game.held || game.noonAt >= 0) return
  const eye = eyeOf(simulation)
  const ahead = moveDirection({ x: 0, y: -1 }, game.camera.yaw)
  const query = worldQuery3D(simulation)
  let best = 0.72
  for (const thing of game.things) {
    if (flatDistance(thing.position3D, game.feet3D) > arm) continue
    const grip = {
      ...thing.position3D,
      y: thing.position3D.y + grips[thing.kind],
    }
    const share = dot(normalize3D({ ...subtract3D(grip, eye), y: 0 }), ahead)
    if (share < best || query.sight(eye, grip, { mask: ['world', 'gate'], skip: ['player'] })) continue
    best = share
    game.near = thing.id
  }
}

/** Finds a free place in front of the player, first where they look and then closer in. */
export function takeAim(simulation: Play) {
  const { game } = simulation
  const thing = heldThing(game)
  game.aim = null
  if (!thing) return
  const { feet3D, things, camera } = game
  const ahead = moveDirection({ x: 0, y: -1 }, camera.yaw)
  const query = worldQuery3D(simulation)
  const chest = { ...feet3D, y: 0.9 }
  // Looking down brings the place closer.
  const far = 1.1 + 0.7 * Math.min(1, Math.max(0, (camera.pitch + 55) / 45))
  const clear = (place: Vector3D) =>
    standable(place) &&
    flatDistance(place, feet3D) > 0.52 &&
    things.every((other) => other === thing || flatDistance(other.position3D, place) > cell * 1.2) &&
    !query.sight(chest, { ...place, y: 0.9 }, { mask: ['world', 'gate'], skip: ['player'] })
  // A stone held over a plate goes to the middle of it.
  const plate =
    thing.kind === 'stone' &&
    plates.find(({ position3D }) => {
      const place = at(feet3D.x + ahead.x * far, 0, feet3D.z + ahead.z * far)
      return flatDistance(position3D, place) < 0.75 && clear(position3D)
    })
  if (plate) {
    game.aim = { position3D: plate.position3D, clear: true }
    return
  }
  let first: Aim | undefined
  for (const distance of [far, far - 0.25, far - 0.5, far + 0.25]) {
    const place = snap(at(feet3D.x + ahead.x * distance, 0, feet3D.z + ahead.z * distance))
    if (clear(place)) {
      game.aim = { position3D: place, clear: true }
      return
    }
    first ??= { position3D: place, clear: false }
  }
  game.aim = first!
}

export function useHands(simulation: Play) {
  const { game } = simulation
  if (game.noonAt >= 0 || !wasPressed(simulation, 'use')) return
  const held = heldThing(game)
  if (!held) {
    const thing = game.things.find(({ id }) => id === game.near)
    if (!thing) return
    removeBody3D(simulation, bodyOf(thing))
    game.held = thing.id
    game.near = null
    playSound(simulation, thing.kind === 'stone' ? 'heave' : 'take', {
      volume: 0.7,
      pitch: 0.05,
    })
    return
  }
  if (!game.aim?.clear) {
    playSound(simulation, 'refuse', { volume: 0.5 })
    return
  }
  held.position3D = {
    ...game.aim.position3D,
    y: held.kind === 'stone' ? 0.22 : 0,
  }
  putBody(simulation, held)
  game.held = null
  game.aim = null
  playSound(simulation, held.kind === 'stone' ? 'thud' : 'set', {
    volume: 0.9,
    pitch: 0.05,
  })
}

/** Turns what is held, or the stand in reach. */
export function turnThing(simulation: Play) {
  const { game } = simulation
  const thing = heldThing(game) ?? game.things.find(({ id }) => id === game.near)
  if (thing?.kind === 'mirror' && game.noonAt < 0 && wasPressed(simulation, 'turn')) {
    thing.turn += 1
    game.turns += 1
    playSound(simulation, 'turn', {
      volume: 0.6,
      position3D: { ...thing.position3D, y: beamHeight },
      pitch: 0.04,
    })
  }
  for (const each of game.things) each.shown += (each.turn - each.shown) * 0.22
}
