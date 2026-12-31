import { forget } from '../shared/characters.ts'
import { rigidDescription, requirePosition } from '../shared/body.ts'
import type { LiveWorld, PhysicsSource } from '../world/world.ts'
import type { Model } from '@automataframework/3d/scene'
import { type Quaternion, type Vector3D } from '@automataframework/core'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { collisionGroups } from '../world/layers.ts'
import { readBody3D, type BodyDescription3D, type ShapeDescription3D } from '../world/shapes.ts'
import { liveWorld } from '../world/world.ts'

const defaultBodyDensity = 1000

export function copyFixed(source: LiveWorld, target: LiveWorld) {
  const fixed: Rapier.RigidBody[] = []
  target.world.forEachRigidBody((body) => {
    if (body.isFixed()) fixed.push(body)
  })
  for (const body of fixed) target.world.removeRigidBody(body)
  source.world.forEachRigidBody((body) => {
    if (!body.isFixed()) return
    const { x, y, z } = body.translation()
    const copy = target.world.createRigidBody(
      Rapier.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(body.rotation()),
    )
    for (let index = 0; index < body.numColliders(); index++) {
      const collider = body.collider(index)
      if (!collider.isEnabled() || collider.isSensor()) continue
      const offset = collider.translationWrtParent()!
      const shape = new Rapier.ColliderDesc(collider.shape)
        .setTranslation(offset.x, offset.y, offset.z)
        .setRotation(collider.rotationWrtParent()!)
        .setCollisionGroups(collider.collisionGroups())
        .setFriction(collider.friction())
        .setRestitution(collider.restitution())
      target.world.createCollider(shape, copy)
    }
  })
}

type Models = Record<string, Model>
export function colliderModel(models: Models | undefined, name: string) {
  const model = models && Object.hasOwn(models, name) ? models[name] : undefined
  if (!model) throw new Error(`Supply model "${name}" for the mesh collider.`)
  return model
}
function geometry(shape: ShapeDescription3D, models: Models, scale: number) {
  const collider = Rapier.ColliderDesc
  switch (shape.shape) {
    case 'mesh': {
      const model = colliderModel(models, shape.model)
      const positions = new Float32Array(model.meshes.reduce((count, mesh) => count + mesh.positions.length, 0))
      const indices = new Uint32Array(model.meshes.reduce((count, mesh) => count + mesh.indices.length, 0))
      let vertex = 0,
        corner = 0
      for (const mesh of model.meshes) {
        const offset = vertex / 3
        for (const coordinate of mesh.positions) positions[vertex++] = coordinate * scale
        for (const index of mesh.indices) indices[corner++] = offset + index
      }
      return collider.trimesh(positions, indices)
    }
    case 'box': {
      const { x, y, z } = shape.size3D
      return collider.cuboid(x / 2, y / 2, z / 2)
    }
    case 'sphere':
      return collider.ball(shape.radius)
    case 'capsule':
      return collider.capsule(shape.height / 2 - shape.radius, shape.radius)
    case 'cylinder':
      return collider.cylinder(shape.height / 2, shape.radius)
    case 'hull': {
      const points = new Float32Array(shape.points3D.flatMap((point) => [point.x, point.y, point.z]))
      const hull = collider.convexHull(points)
      // Rapier defers hull construction until the collider is attached. Validate before adding the body.
      const rawHull = hull?.shape.intoRaw()
      if (!hull || !rawHull) throw new Error('Give the hull four points that do not lie in one plane.')
      rawHull.free()
      return hull
    }
  }
}

function describeShape(shape: ShapeDescription3D, layers: string[], models: Models, scale: number) {
  const groups = collisionGroups(layers, shape.layer, shape.mask)
  const description = geometry(shape, models, scale)
  if (shape.position3D) {
    const { x, y, z } = shape.position3D
    description.setTranslation(x, y, z)
  }
  if (shape.rotation3D) description.setRotation(shape.rotation3D)
  return description
    .setCollisionGroups(groups)
    .setSensor(shape.sensor ?? false)
    .setFriction(shape.friction ?? 0.5)
    .setRestitution(shape.bounce ?? 0)
    .setDensity(shape.density ?? defaultBodyDensity)
}

const colliderId = (id: string, index: number) => `${id}:${index}`

/**
 * Creates a spatial rigid body with its configured shapes.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param description - Body and collider settings.
 * @param position3D - Initial position.
 * @param rotation3D - Initial orientation.
 * @param models - Models supplying mesh geometry.
 * @param meshScale - Scale for mesh colliders.
 */
export function addBody3D(
  source: PhysicsSource,
  id: string,
  description: BodyDescription3D,
  position3D: Vector3D,
  rotation3D?: Quaternion,
  models: Models = {},
  meshScale = 1,
) {
  const live = liveWorld(source)
  if (live.bodies.has(id)) throw new Error(`Choose another body name because "${id}" is already in use.`)
  const data = readBody3D(description)
  const shapes = data.shapes.map((shape) => describeShape(shape, live.layers, models, meshScale))
  const settings = rigidDescription(Rapier.RigidBodyDesc, data)
  settings.setTranslation(position3D.x, position3D.y, position3D.z)
  if (rotation3D) settings.setRotation(rotation3D)
  if (data.lockRotation) settings.lockRotations()
  if (data.gravityScale !== undefined) settings.setGravityScale(data.gravityScale)
  if (data.velocity3D) {
    const { x, y, z } = data.velocity3D
    settings.setLinvel(x, y, z)
  }
  const body = live.world.createRigidBody(settings)
  live.bodies.set(id, body.handle)
  if (body.isFixed()) live.staticRevision++
  shapes.forEach((shape, index) => {
    const collider = live.world.createCollider(shape, body)
    const key = colliderId(id, index)
    live.colliders.set(key, collider.handle)
    live.grounds.set(key, data.shapes[index]!.ground ?? 'default')
  })
  delete live.saved
}

function bodyOf(source: PhysicsSource, id: string) {
  const live = liveWorld(source)
  const handle = live.bodies.get(id)
  if (handle === undefined) throw new Error(`Add body "${id}" before using it.`)
  const body = live.world.getRigidBody(handle)
  if (!body) throw new Error(`Body "${id}" is missing from the physics world.`)
  return body
}

/**
 * Removes a spatial body from the physics world.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 */
export function removeBody3D(source: PhysicsSource, id: string) {
  const live = liveWorld(source)
  const body = bodyOf(source, id)
  for (let index = 0; index < body.numColliders(); index++) {
    live.colliders.delete(colliderId(id, index))
    live.grounds.delete(colliderId(id, index))
  }
  if (body.isFixed()) live.staticRevision++
  live.world.removeRigidBody(body)
  live.bodies.delete(id)
  forget(live, id)
  delete live.saved
}

/**
 * Reads the position of a spatial body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param into - Optional destination vector.
 */
export const bodyPosition3D = (source: PhysicsSource, id: string, into?: Vector3D): Vector3D =>
  bodyOf(source, id).translation(into)
/**
 * Reads the linear velocity of a spatial body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param into - Optional destination vector.
 */
export const bodyVelocity3D = (source: PhysicsSource, id: string, into?: Vector3D): Vector3D =>
  bodyOf(source, id).linvel(into)
/**
 * Reads a spatial body's orientation as a quaternion.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param into - Optional destination quaternion.
 */
export const bodyRotation3D = (source: PhysicsSource, id: string, into?: Quaternion): Quaternion =>
  bodyOf(source, id).rotation(into)

/**
 * Sets a spatial body's linear velocity.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param velocity3D - New velocity vector.
 */
export function setBodyVelocity3D(source: PhysicsSource, id: string, velocity3D: Vector3D) {
  bodyOf(source, id).setLinvel(velocity3D, true)
  delete liveWorld(source).saved
}

/**
 * Sets a spatial body's angular velocity.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param angularVelocity3D - Rotation about the world axes in radians per second.
 */
export function setBodyAngularVelocity(source: PhysicsSource, id: string, angularVelocity3D: Vector3D) {
  bodyOf(source, id).setAngvel(angularVelocity3D, true)
  delete liveWorld(source).saved
}

/**
 * Immediately places a spatial body at a position and optional orientation.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param position3D - Destination position.
 * @param rotation3D - New orientation.
 */
export function placeBody3D(source: PhysicsSource, id: string, position3D: Vector3D, rotation3D?: Quaternion) {
  const body = bodyOf(source, id)
  if (body.isFixed()) liveWorld(source).staticRevision++
  body.setTranslation(position3D, true)
  if (rotation3D) body.setRotation(rotation3D, true)
  delete liveWorld(source).saved
}

/**
 * Changes the gravity multiplier of a spatial body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param scale - Multiplier for world gravity.
 */
export function setBodyGravityScale3D(source: PhysicsSource, id: string, scale: number) {
  bodyOf(source, id).setGravityScale(scale, true)
  delete liveWorld(source).saved
}

/**
 * Enables or disables selected colliders on a spatial body.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param shape - Collider index or all colliders.
 * @param enabled - Whether the colliders participate.
 */
export function setShapeEnabled3D(source: PhysicsSource, id: string, shape: number | 'all', enabled: boolean) {
  const body = bodyOf(source, id)
  if (shape === 'all') {
    for (let index = 0; index < body.numColliders(); index++) body.collider(index).setEnabled(enabled)
  } else if (!Number.isInteger(shape) || shape < 0 || shape >= body.numColliders())
    throw new Error(`Choose an existing shape on body "${id}".`)
  else body.collider(shape).setEnabled(enabled)
  if (body.isFixed()) liveWorld(source).staticRevision++
  delete liveWorld(source).saved
}

/**
 * Sets a kinematic body's target for the next spatial step.
 * @param source - Physics world owner.
 * @param id - Body identifier.
 * @param position3D - Next position.
 * @param rotation3D - Next orientation.
 */
export function moveBodyTo3D(source: PhysicsSource, id: string, position3D: Vector3D, rotation3D?: Quaternion) {
  const body = bodyOf(source, id)
  requirePosition(id, body, Rapier.RigidBodyType.KinematicPositionBased)
  body.setNextKinematicTranslation(position3D)
  if (rotation3D) body.setNextKinematicRotation(rotation3D)
  delete liveWorld(source).saved
}
