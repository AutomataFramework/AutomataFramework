import { forget } from '../shared/characters.ts'
import Rapier from '@dimforge/rapier2d-deterministic-compat'
import { scale2D, type Vector2D } from '@automataframework/core'
import type { PhysicsSource } from '../shared/snapshot.ts'
import { rigidDescription, requirePosition } from '../shared/body.ts'
import { collisionGroups } from '../world/layers.ts'
import { liveWorld2D, floorGroup } from '../world-2d/world.ts'
import { readBody2D, type BodyDescription2D, type ShapeDescription2D } from '../world-2d/settings.ts'

const radians = Math.PI / 180
function geometry(shape: ShapeDescription2D, unit: number) {
  const collider = Rapier.ColliderDesc
  switch (shape.shape) {
    case 'box':
      return collider.cuboid(shape.size2D.x / (2 * unit), shape.size2D.y / (2 * unit))
    case 'circle':
      return collider.ball(shape.radius / unit)
    case 'capsule':
      return collider.capsule((shape.height / 2 - shape.radius) / unit, shape.radius / unit)
    case 'hull': {
      const points = new Float32Array(shape.points2D.flatMap(({ x, y }) => [x / unit, y / unit]))
      const hull = collider.convexHull(points)
      const raw = hull?.shape.intoRaw()
      if (!hull || !raw) throw Error('Give the hull three points that do not lie on one line.')
      raw.free()
      return hull
    }
  }
}
function describe(shape: ShapeDescription2D, unit: number, layers: string[]) {
  const groups = collisionGroups(layers, shape.layer, shape.mask)
  const collider = geometry(shape, unit)
  if (shape.position2D) collider.setTranslation(shape.position2D.x / unit, shape.position2D.y / unit)
  if (shape.rotation !== undefined) collider.setRotation(shape.rotation * radians)
  return collider
    .setCollisionGroups(groups)
    .setSensor(shape.sensor ?? false)
    .setFriction(shape.friction ?? 0.5)
    .setRestitution(shape.bounce ?? 0)
    .setDensity(shape.density ?? 1000)
}

/**
 * Creates a planar rigid body with its configured shapes.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param description - Body and collider settings.
 * @param position2D - Initial position.
 * @param rotation - Initial angle in degrees.
 */
export function addBody2D(
  source: PhysicsSource,
  id: string,
  description: BodyDescription2D,
  position2D: Vector2D,
  rotation?: number,
) {
  const live = liveWorld2D(source)
  if (live.bodies.has(id)) throw Error(`Choose another body name because "${id}" is already in use.`)
  const unit = live.pixelsPerMetre
  const data = readBody2D(description)
  const shapes = data.shapes.map((shape) => describe(shape, unit, live.layers))
  const settings = rigidDescription(Rapier.RigidBodyDesc, data)
  settings.setTranslation(position2D.x / unit, position2D.y / unit)
  if (rotation !== undefined) settings.setRotation(rotation * radians)
  if (data.lockRotation) settings.lockRotations()
  if (data.gravityScale !== undefined) settings.setGravityScale(data.gravityScale)
  if (data.velocity2D) settings.setLinvel(data.velocity2D.x / unit, data.velocity2D.y / unit)
  if (data.linearDamping !== undefined) settings.setLinearDamping(data.linearDamping)
  if (data.angularDamping !== undefined) settings.setAngularDamping(data.angularDamping)
  const body = live.world.createRigidBody(settings)
  live.bodies.set(id, body.handle)
  shapes.forEach((shape, index) => {
    const key = `${id}:${index}`
    if (live.hasCapsule && data.shapes[index]!.oneWay) shape.setSolverGroups(floorGroup)
    live.colliders.set(key, live.world.createCollider(shape, body).handle)
    live.grounds.set(key, data.shapes[index]!.ground ?? 'default')
    if (data.shapes[index]!.oneWay) live.oneWay.add(key)
  })
  delete live.saved
}

export function bodyOf(source: PhysicsSource, id: string) {
  const live = liveWorld2D(source)
  const handle = live.bodies.get(id)
  if (handle === undefined) throw Error(`Add body "${id}" before using it.`)
  return live.world.getRigidBody(handle)
}
/**
 * Removes a planar body from the physics world.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 */
export function removeBody2D(source: PhysicsSource, id: string) {
  const live = liveWorld2D(source)
  const body = bodyOf(source, id)
  for (let index = 0; index < body.numColliders(); index++) {
    const key = `${id}:${index}`
    live.colliders.delete(key)
    live.grounds.delete(key)
    live.oneWay.delete(key)
  }
  live.world.removeRigidBody(body)
  live.bodies.delete(id)
  forget(live, id)
  delete live.saved
}
/**
 * Reads the position of a planar body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param into - Optional destination vector.
 */
export function bodyPosition2D(source: PhysicsSource, id: string, into?: Vector2D) {
  return scale2D(bodyOf(source, id).translation(into), liveWorld2D(source).pixelsPerMetre, into)
}
/**
 * Reads the linear velocity of a planar body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param into - Optional destination vector.
 */
export function bodyVelocity2D(source: PhysicsSource, id: string, into?: Vector2D) {
  return scale2D(bodyOf(source, id).linvel(into), liveWorld2D(source).pixelsPerMetre, into)
}
/**
 * Returns a planar body's rotation in degrees.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 */
export function bodyRotation2D(source: PhysicsSource, id: string) {
  return bodyOf(source, id).rotation() / radians
}
/**
 * Sets a planar body's linear velocity.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param velocity2D - New velocity vector.
 */
export function setBodyVelocity2D(source: PhysicsSource, id: string, velocity2D: Vector2D) {
  const live = liveWorld2D(source)
  bodyOf(source, id).setLinvel(scale2D(velocity2D, 1 / live.pixelsPerMetre), true)
  delete live.saved
}
/**
 * Applies an impulse at a planar body's centre of mass.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param impulse2D - Change in momentum in newton seconds.
 */
export function applyBodyImpulse2D(source: PhysicsSource, id: string, impulse2D: Vector2D) {
  bodyOf(source, id).applyImpulse(impulse2D, true)
  delete liveWorld2D(source).saved
}
/**
 * Immediately places a planar body at a position and optional angle.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param position2D - Destination position.
 * @param rotation - New angle in degrees.
 */
export function placeBody2D(source: PhysicsSource, id: string, position2D: Vector2D, rotation?: number) {
  const live = liveWorld2D(source)
  const body = bodyOf(source, id)
  body.setTranslation(scale2D(position2D, 1 / live.pixelsPerMetre), true)
  if (rotation !== undefined) body.setRotation(rotation * radians, true)
  delete live.saved
}
/**
 * Sets a kinematic body's target for the next planar step.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param position2D - Next position.
 * @param rotation - Next angle in degrees.
 */
export function moveBodyTo2D(source: PhysicsSource, id: string, position2D: Vector2D, rotation?: number) {
  const live = liveWorld2D(source)
  const body = bodyOf(source, id)
  requirePosition(id, body, Rapier.RigidBodyType.KinematicPositionBased)
  body.setNextKinematicTranslation(scale2D(position2D, 1 / live.pixelsPerMetre))
  if (rotation !== undefined) body.setNextKinematicRotation(rotation * radians)
  delete live.saved
}
/**
 * Changes the gravity multiplier of a planar body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param scale - Multiplier for world gravity.
 */
export function setBodyGravityScale2D(source: PhysicsSource, id: string, scale: number) {
  bodyOf(source, id).setGravityScale(scale, true)
  delete liveWorld2D(source).saved
}
/**
 * Enables or disables a collider on a planar body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param shape - Collider index.
 * @param enabled - Whether the collider participates.
 */
export function setShapeEnabled2D(source: PhysicsSource, id: string, shape: number, enabled: boolean) {
  const body = bodyOf(source, id)
  if (!Number.isInteger(shape) || shape < 0 || shape >= body.numColliders())
    throw Error(`Choose an existing shape on body "${id}".`)
  body.collider(shape).setEnabled(enabled)
  delete liveWorld2D(source).saved
}
