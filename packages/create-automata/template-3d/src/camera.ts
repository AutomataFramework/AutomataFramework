import type { Simulation } from '@automataframework/core'
import {
  cameras3D,
  createShoulderCamera,
  followTarget,
  placeFigure,
  pose,
  readLook,
  stepFigures,
  clips,
  playAnimation3D,
  setAnimation3D,
  stepShoulderCamera,
} from '@automataframework/3d/scene'
import {
  animationPlayback,
  gameTick,
  distance3D,
  scale3D,
  sharedAtom,
  subtract3D,
  ticksPerSecond,
  wasPressed,
  yawQuaternion,
} from '@automataframework/core'
import { roomQuery } from './room.ts'
import { previous, yard } from './things.ts'

export const cameraSettings = cameras3D()
export const camera = sharedAtom('camera', createShoulderCamera(cameraSettings))

/** Blend the walk and run by the player's actual speed, including when a wall stops them. */
export function moveFigure(simulation: Simulation) {
  const { player } = simulation.shared(yard).get()
  const step = distance3D(player.position3D, simulation.shared(previous).get())
  const actor = simulation.entities.queryFirst(pose)!
  // Ignore the small oscillations as the player settles after release.
  if (step > player.speed * 0.01) {
    if (!actor.has(animationPlayback)) playAnimation3D(simulation, actor, 'stride')
    setAnimation3D(simulation, actor, 'speed', (1.7 * step) / player.speed)
  } else if (actor.has(animationPlayback)) {
    actor.remove(animationPlayback)
    actor.get(clips)!.layers.length = 0
  }
  placeFigure(actor, {
    position3D: { ...player.position3D },
    rotation3D: yawQuaternion(player.facing.value),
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
  store.set(
    stepShoulderCamera(
      simulation,
      store.get(),
      {
        look: readLook(simulation),
        recenter: wasPressed(simulation, 'recenter'),
        target: followTarget(position3D, facing3D, velocity3D),
      },
      roomQuery(simulation),
      gameTick(simulation),
      cameraSettings,
    ),
  )
}
