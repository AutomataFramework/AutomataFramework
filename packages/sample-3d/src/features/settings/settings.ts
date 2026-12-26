import { type Simulation } from '@automataframework/core'
import { sceneKind3D, type CameraSettings } from '@automataframework/3d/scene'
import { physicsKinds3D, movement3D, type PhysicsSettings3D } from '@automataframework/physics'
import { worldKinds, worldComponents } from '@automataframework/worlds'
import { life } from '@automataframework/extensions/life'
import { levels } from '@automataframework/extensions/levels'
import { goals } from '@automataframework/extensions/goals'
import { brains } from '@automataframework/extensions/brains'
import { paths } from '@automataframework/extensions/paths'
import { maps } from '@automataframework/extensions/maps'

const kinds = {
  ...levels.kinds,
  ...physicsKinds3D,
  ...worldKinds,
  scene3D: sceneKind3D({ components: worldComponents }),
}
export const extensions = Object.freeze([life, { ...levels, kinds }, goals, paths, brains, maps])

export function settings(simulation: Simulation) {
  return {
    physics: simulation.content<PhysicsSettings3D>('physics3D', 'physics'),
    movement: movement3D(simulation.content('movement3D', 'movement')),
    cameras: simulation.content<CameraSettings>('cameras3D', 'cameras'),
  }
}
export type Settings = ReturnType<typeof settings>
