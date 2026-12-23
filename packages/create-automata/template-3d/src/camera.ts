import type { Simulation } from '@automataframework/core'
import {
  cameras3D,
  createShoulderCamera3D,
  placeFigure3D,
  pose3D,
  readLook3D,
  stepFigures3D,
  strideLayer3D,
  updateShoulderCamera3D,
} from '@automataframework/3d/scene'
import {
  angleOf,
  cosine,
  distance3D,
  scale3D,
  shared,
  sine,
  subtract3D,
  ticksPerSecond,
  wasPressed,
} from '@automataframework/core'
import { roomQuery } from './room.ts'
import { previous, yard } from './things.ts'

export const cameraSettings = cameras3D({ shoulder: { boxAcross: 0.15, boxAlong: 0.15, leadSeconds: 0.05 } })
export const camera = shared('camera', createShoulderCamera3D(cameraSettings))

/** Stands the figure where the player is, and swings its legs by how far the player walked. */
export function moveFigure(simulation: Simulation) {
  const { player } = simulation.shared(yard)
  const step = distance3D(player.position3D, simulation.shared(previous))
  player.walked += step
  const halfTurn = angleOf(player.facing3D.x, player.facing3D.z) / 2
  placeFigure3D(simulation.entities.queryFirst(pose3D)!, {
    position3D: { ...player.position3D },
    rotation3D: { x: 0, y: sine(halfTurn), z: 0, w: cosine(halfTurn) },
  })
  stepFigures3D(simulation.entities, () => (step ? [strideLayer3D(player.walked)] : []))
}

/** Runs after moveFigure, which still needs the place of the last tick. */
export function followPlayer(simulation: Simulation) {
  const { position3D, facing3D } = simulation.shared(yard).player
  const last = simulation.shared(previous)
  const velocity3D = scale3D(subtract3D(position3D, last), ticksPerSecond)
  Object.assign(last, position3D)
  updateShoulderCamera3D(
    simulation,
    simulation.shared(camera),
    {
      look: readLook3D(simulation),
      recenter: wasPressed(simulation, 'recenter'),
      target: { body: 'player', position3D, velocity3D, facing3D, grounded: true, landed: 0 },
    },
    roomQuery(simulation),
    simulation.state.tick,
    cameraSettings,
  )
}
