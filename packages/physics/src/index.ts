export { physics3D, physicsSchema3D, bodySchema3D, shapeSchema3D } from './kinds.ts'
export type { PhysicsSettings3D, BodyDescription3D, ShapeDescription3D } from './kinds.ts'
export { loadPhysics3D, physicsStats3D } from './features/engine/engine.ts'
export type { PhysicsEngine3D } from './features/engine/engine.ts'
export { startPhysics3D } from './features/part/part.ts'
export type { SavedPhysics3D } from './features/part/part.ts'
export {
  addBody3D,
  removeBody3D,
  bodyPosition3D,
  bodyRotation3D,
  bodyVelocity3D,
  setBodyVelocity3D,
  placeBody3D,
  setBodyGravityScale3D,
  setShapeEnabled3D,
} from './features/bodies/bodies.ts'
export { worldQuery3D } from './features/queries/queries.ts'
