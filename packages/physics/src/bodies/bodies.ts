import { forget } from '../shared/characters.ts'
import { rigidDescription, requirePosition } from '../shared/body.ts'
import type { PhysicsSource } from '../world/world.ts'
import type { Model3D } from '@automataframework/3d/scene'
import { type Quaternion3D, type Vector3D } from '@automataframework/core'
import Rapier from '@dimforge/rapier3d-deterministic-compat'
import { collisionGroups } from '../world/layers.ts'
import { readBody3D, type BodyDescription3D, type ShapeDescription3D } from '../world/shapes.ts'
import { liveWorld } from '../world/world.ts'

const defaultBodyDensity = 1000

type Models = Record<string, Model3D>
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

export function addBody3D(
  source: PhysicsSource,
  id: string,
  description: BodyDescription3D,
  position3D: Vector3D,
  rotation3D?: Quaternion3D,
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

export function removeBody3D(source: PhysicsSource, id: string) {
  const live = liveWorld(source)
  const body = bodyOf(source, id)
  for (let index = 0; index < body.numColliders(); index++) {
    live.colliders.delete(colliderId(id, index))
    live.grounds.delete(colliderId(id, index))
  }
  live.world.removeRigidBody(body)
  live.bodies.delete(id)
  forget(live, id)
  delete live.saved
}

export const bodyPosition3D = (source: PhysicsSource, id: string, into?: Vector3D): Vector3D =>
  bodyOf(source, id).translation(into)
export const bodyVelocity3D = (source: PhysicsSource, id: string, into?: Vector3D): Vector3D =>
  bodyOf(source, id).linvel(into)
export const bodyRotation3D = (source: PhysicsSource, id: string, into?: Quaternion3D): Quaternion3D =>
  bodyOf(source, id).rotation(into)

export function setBodyVelocity3D(source: PhysicsSource, id: string, velocity3D: Vector3D) {
  bodyOf(source, id).setLinvel(velocity3D, true)
  delete liveWorld(source).saved
}

export function placeBody3D(source: PhysicsSource, id: string, position3D: Vector3D, rotation3D?: Quaternion3D) {
  const body = bodyOf(source, id)
  body.setTranslation(position3D, true)
  if (rotation3D) body.setRotation(rotation3D, true)
  delete liveWorld(source).saved
}

export function setBodyGravityScale3D(source: PhysicsSource, id: string, scale: number) {
  bodyOf(source, id).setGravityScale(scale, true)
  delete liveWorld(source).saved
}

export function setShapeEnabled3D(source: PhysicsSource, id: string, shape: number | 'all', enabled: boolean) {
  const body = bodyOf(source, id)
  if (shape === 'all') {
    for (let index = 0; index < body.numColliders(); index++) body.collider(index).setEnabled(enabled)
  } else if (!Number.isInteger(shape) || shape < 0 || shape >= body.numColliders())
    throw new Error(`Choose an existing shape on body "${id}".`)
  else body.collider(shape).setEnabled(enabled)
  delete liveWorld(source).saved
}

export function moveBodyTo3D(source: PhysicsSource, id: string, position3D: Vector3D, rotation3D?: Quaternion3D) {
  const body = bodyOf(source, id)
  requirePosition(id, body, Rapier.RigidBodyType.KinematicPositionBased)
  body.setNextKinematicTranslation(position3D)
  if (rotation3D) body.setNextKinematicRotation(rotation3D)
  delete liveWorld(source).saved
}
