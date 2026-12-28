import type { Simulation } from '@automataframework/core'
import {
  cameras3D,
  createShoulderCamera,
  placeFigure,
  pose,
  readLook,
  stepFigures,
  clips,
  playAnimation3D,
  setAnimation3D,
  updateShoulderCamera,
} from '@automataframework/3d/scene'
import {
  angleOf,
  animationPlayback,
  gameTick,
  cosine,
  distance3D,
  scale3D,
  sharedAtom,
  sine,
  subtract3D,
  ticksPerSecond,
  wasPressed,
} from '@automataframework/core'
import { roomQuery } from './room.ts'
import { previous, yard } from './things.ts'

export const cameraSettings = cameras3D({ shoulder: { boxAcross: 0.15, boxAlong: 0.15, leadSeconds: 0.05 } })
export const camera = sharedAtom('camera', createShoulderCamera(cameraSettings))

/** Blend the walk and run by the player's actual speed, including when a wall stops them. */
export function moveFigure(simulation: Simulation) {
  const { player } = simulation.shared(yard).get()
  const step = distance3D(player.position3D, simulation.shared(previous).get())
  const actor = simulation.entities.queryFirst(pose)!
  if (step) {
    if (!actor.has(animationPlayback)) playAnimation3D(simulation, actor, 'stride')
    setAnimation3D(simulation, actor, 'speed', (1.7 * step) / player.speed)
  } else if (actor.has(animationPlayback)) {
    actor.remove(animationPlayback)
    actor.get(clips)!.layers.length = 0
  }
  const halfTurn = angleOf(player.facing3D.x, player.facing3D.z) / 2
  placeFigure(actor, {
    position3D: { ...player.position3D },
    rotation3D: { x: 0, y: sine(halfTurn), z: 0, w: cosine(halfTurn) },
  })
  stepFigures(simulation.entities)
}

/** Runs after moveFigure, which still needs the place of the last tick. */
export function followPlayer(simulation: Simulation) {
  const { position3D, facing3D } = simulation.shared(yard).get().player
  const last = simulation.shared(previous).get()
  const velocity3D = scale3D(subtract3D(position3D, last), ticksPerSecond)
  if (velocity3D.x || velocity3D.y || velocity3D.z) simulation.shared(previous).set({ ...position3D })
  const store = simulation.shared(camera)
  const current = store.get()
  // The camera update writes into its vectors, springs and wall fade records.
  const next = {
    ...current,
    speed: { ...current.speed },
    follow3D: current.follow3D && { ...current.follow3D },
    pivot3D: { ...current.pivot3D },
    height: { ...current.height },
    leadX: { ...current.leadX },
    leadZ: { ...current.leadZ },
    widen: { ...current.widen },
    dip: { ...current.dip },
    holds: { ...current.holds },
    fades: { ...current.fades },
  }
  updateShoulderCamera(
    simulation,
    next,
    {
      look: readLook(simulation),
      recenter: wasPressed(simulation, 'recenter'),
      target: { body: 'player', position3D, velocity3D, facing3D, grounded: true, landed: 0 },
    },
    roomQuery(simulation),
    gameTick(simulation),
    cameraSettings,
  )
  store.set(next)
}
