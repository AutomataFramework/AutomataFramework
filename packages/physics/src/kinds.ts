export {
  movement2D,
  movementSchema2D,
  type Movement2D,
  type MovementSettings2D,
  type FloatingSettings2D,
  type FloatingCapsule2D,
  type CharacterInput2D,
  type CharacterController2D,
} from './world-2d/movement.ts'
export type { CharacterController3D } from './world/shapes.ts'
export type { BodyType } from './shared/fields.ts'
export { physics3D, physicsSchema3D } from './world/settings.ts'
export type { PhysicsSettings3D } from './world/settings.ts'
export { bodySchema3D, shapeSchema3D } from './world/shapes.ts'
export type { BodyDescription3D, ShapeDescription3D } from './world/shapes.ts'
import { physicsKinds3D as worldKinds } from './world/settings.ts'
export { physicsComponents3D } from './world/shapes.ts'
export { physicsProblems } from './world/check.ts'
import { movementKind3D, movement3D } from './world/movement.ts'
export {
  movement3D,
  movementSchema3D,
  type FloatingCapsule3D,
  type FloatingSettings3D,
  type MovementSettings3D,
} from './world/movement.ts'
/** Groups content definitions for 3D physics. */
export const physicsKinds3D = Object.freeze({ ...worldKinds, movement3D: { ...movementKind3D, parse: movement3D } })
export {
  physics2D,
  physicsSchema2D,
  physicsKinds2D,
  shapeSchema2D,
  bodySchema2D,
  physicsComponents2D,
  type PhysicsSettings2D,
  type ShapeDescription2D,
  type BodyDescription2D,
} from './world-2d/settings.ts'
