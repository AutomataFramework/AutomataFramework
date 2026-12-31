export type { PhysicsSource } from './shared/snapshot.ts'
export type { CharacterController3D } from './world/shapes.ts'
export { footsteps } from './shared/characters.ts'
export { moveCharacter3D } from './movement/character.ts'
export type { BodyType } from './shared/fields.ts'
import { liveWorld } from './world/world.ts'
import { sceneBodies } from './movement/scene-bodies.ts'

export { physics3D, physicsSchema3D, bodySchema3D, shapeSchema3D } from './kinds.ts'
export type { PhysicsSettings3D, BodyDescription3D, ShapeDescription3D } from './kinds.ts'
export { loadPhysics3D, physicsStats3D } from './world/engine.ts'
export type { PhysicsEngine3D } from './world/engine.ts'
export { physicsModule3D } from './module.ts'
export type { SavedPhysics3D } from './module.ts'
export {
  addBody3D,
  removeBody3D,
  bodyPosition3D,
  bodyRotation3D,
  bodyVelocity3D,
  setBodyVelocity3D,
  setBodyAngularVelocity,
  placeBody3D,
  moveBodyTo3D,
  setBodyGravityScale3D,
  setShapeEnabled3D,
} from './bodies/bodies.ts'
export { worldQuery3D } from './bodies/queries.ts'
export { touches3D, type PhysicsTouch3D } from './world/touches.ts'
export { physicsKinds3D, physicsComponents3D } from './kinds.ts'
/**
 * Creates physics bodies for a resolved 3D scene.
 * @param source - Physics world owner.
 * @param resolved - Scene with expanded objects.
 * @param options - Body creation options.
 */
export const addSceneBodies3D = sceneBodies(liveWorld)
export {
  movement3D,
  movementSchema3D,
  type FloatingCapsule3D,
  type FloatingSettings3D,
  type MovementSettings3D,
} from './kinds.ts'
export { addFloatingCapsule3D, updateFloatingCapsule, capsuleFeet, capsuleCameraTarget } from './movement/capsule.ts'
export {
  type CharacterInput3D,
  moveFloatingCapsule3D,
  resetFloatingCapsule3D,
  capsuleRotation,
  landingMark,
} from './movement/movement.ts'
export {
  jointSchema3D,
  type JointDescription3D,
  type JointHandle3D,
  type RagdollJoint3D,
  type RagdollBone3D,
} from './joints/schema.ts'
export { addJoint3D, removeJoint3D } from './joints/joints.ts'
export { ragdollBones } from './joints/bones.ts'
export { startRagdoll3D, readRagdoll3D, stopRagdoll3D } from './joints/ragdoll.ts'
