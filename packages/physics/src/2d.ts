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
export {
  addFloatingCapsule2D,
  resetFloatingCapsule2D,
  moveFloatingCapsule2D,
  moveCharacter2D,
} from './movement-2d/movement.ts'
export type { BodyType } from './shared/fields.ts'
export type { PhysicsSource } from './shared/snapshot.ts'
export type { PhysicsTouch as PhysicsTouch2D } from './shared/touches.ts'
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
export { loadPhysics2D, physicsStats2D, touches2D, type PhysicsEngine2D } from './world-2d/world.ts'
export { physicsModule2D, type SavedPhysics2D } from './movement-2d/part.ts'
export {
  addBody2D,
  removeBody2D,
  placeBody2D,
  moveBodyTo2D,
  setShapeEnabled2D,
  setBodyGravityScale2D,
  bodyPosition2D,
  bodyVelocity2D,
  setBodyVelocity2D,
  applyBodyImpulse2D,
  bodyRotation2D,
} from './bodies-2d/bodies.ts'
export { addSceneBodies2D } from './movement-2d/scene.ts'
export { addTilemapColliders2D } from './bodies-2d/tiles.ts'
export { worldQuery2D } from './bodies-2d/queries.ts'
