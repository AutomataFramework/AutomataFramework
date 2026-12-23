export { physics3D, physicsSchema3D } from './world/settings.ts'
export type { PhysicsSettings3D } from './world/settings.ts'
export { bodySchema3D, shapeSchema3D } from './world/shapes.ts'
export type { BodyDescription3D, ShapeDescription3D } from './world/shapes.ts'
import { physicsKinds3D as worldKinds } from './world/settings.ts'
export { physicsComponents3D } from './world/shapes.ts'
export { physicsProblems3D } from './world/check.ts'
import { movementSchema3D } from './movement/settings.ts'
export {
  movement3D,
  movementSchema3D,
  type FloatingCapsule3D,
  type FloatingSettings3D,
  type MovementSettings3D,
} from './movement/settings.ts'
export const physicsKinds3D = Object.freeze({ ...worldKinds, movement3D: movementSchema3D })
