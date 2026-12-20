export { physics3D, physicsSchema3D } from './features/settings/settings.ts'
export type { PhysicsSettings3D } from './features/settings/settings.ts'
export { bodySchema3D, shapeSchema3D } from './features/shapes/shapes.ts'
export type { BodyDescription3D, ShapeDescription3D } from './features/shapes/shapes.ts'
import { physicsKinds3D as worldKinds } from './features/settings/settings.ts'
export { physicsComponents3D } from './features/shapes/shapes.ts'
export { physicsProblems3D } from './features/shapes/check.ts'
import { movementSchema3D } from './features/movement-settings/settings.ts'
export {
  movement3D,
  movementSchema3D,
  type FloatingCapsule3D,
  type FloatingSettings3D,
  type MovementSettings3D,
} from './features/movement-settings/settings.ts'
export const physicsKinds3D = Object.freeze({ ...worldKinds, movement3D: movementSchema3D })
