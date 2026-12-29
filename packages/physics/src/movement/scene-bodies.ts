import { addFloatingCapsule3D } from './capsule.ts'
import { movement3D } from '../world/movement.ts'
import type { LiveWorld, PhysicsSource } from '../world/world.ts'
import type { Model, ResolvedScene } from '@automataframework/3d/scene'
import type { Vector3D } from '@automataframework/core'
import { colliderModel, addBody3D, placeBody3D, removeBody3D } from '../bodies/bodies.ts'
import { physicsComponents3D, readBody3D, type ShapeDescription3D, type BodyDescription3D } from '../world/shapes.ts'
import { worldScale, scaleProblem, scaleFix } from '../world/check.ts'

type Object3D = ResolvedScene['objects'][number]
type Options = { models?: Record<string, Model>; grow?(object: Object3D): number }
type Record3D = { description: string; matrix: string; meshes: Model[] }
type SceneWorld = LiveWorld & {
  scene?: { world: unknown; records: Map<string, Record3D> }
}

function rotation({ world: m }: Object3D, scale: Vector3D) {
  const a = m[0]! / scale.x,
    b = m[4]! / scale.y,
    c = m[8]! / scale.z
  const d = m[1]! / scale.x,
    e = m[5]! / scale.y,
    f = m[9]! / scale.z
  const g = m[2]! / scale.x,
    h = m[6]! / scale.y,
    i = m[10]! / scale.z
  const trace = a + e + i
  if (trace > 0) {
    const s = 2 * Math.sqrt(1 + trace)
    return { w: s / 4, x: (h - f) / s, y: (c - g) / s, z: (d - b) / s }
  }
  if (a > e && a > i) {
    const s = 2 * Math.sqrt(1 + a - e - i)
    return { w: (h - f) / s, x: s / 4, y: (b + d) / s, z: (c + g) / s }
  }
  if (e > i) {
    const s = 2 * Math.sqrt(1 + e - a - i)
    return { w: (c - g) / s, x: (b + d) / s, y: s / 4, z: (f + h) / s }
  }
  const s = 2 * Math.sqrt(1 + i - a - e)
  return { w: (d - b) / s, x: (c + g) / s, y: (f + h) / s, z: s / 4 }
}

function scaled(id: string, shape: ShapeDescription3D, scale: Vector3D, grow = 1): ShapeDescription3D {
  const multiply = ({ x, y, z }: Vector3D) => ({ x: x * scale.x * grow, y: y * scale.y * grow, z: z * scale.z * grow })
  if (shape.position3D) shape.position3D = multiply(shape.position3D)
  if (shape.shape === 'box') return { ...shape, size3D: multiply(shape.size3D) }
  if (shape.shape === 'hull') return { ...shape, points3D: shape.points3D.map(multiply) }
  if (scaleProblem(shape.shape, scale))
    throw new Error('"' + id + '" scales a ' + shape.shape + ' unevenly. ' + scaleFix)
  if (shape.shape === 'mesh') return shape
  const factor = scale.x * grow
  if (shape.shape !== 'sphere') shape.height *= factor
  shape.radius *= factor
  return shape
}

export function sceneBodies(current: (source: PhysicsSource) => SceneWorld) {
  return function addSceneBodies3D(source: PhysicsSource, resolved: ResolvedScene, options: Options = {}) {
    const live = current(source)
    if (!live.scene || live.scene.world !== live.world) live.scene = { world: live.world, records: new Map() }
    const { records } = live.scene
    const remaining = new Set([...records.keys(), ...live.characters.keys()])
    for (const item of resolved.objects) {
      const { id, world, region, components } = item
      if (components?.characterController3D) {
        remaining.delete(id)
        if (region || components.body3D) throw Error('A character supplies its own body: ' + id)
        const { movement } = physicsComponents3D.characterController3D.parse(components.characterController3D)
        const matrix = world.join(',')
        const settings = movement3D(movement ? live.content('movement3D', movement) : {})
        const description = JSON.stringify(['character', movement, settings.floating])
        const previous = records.get(id)
        if (previous?.description === description && previous.matrix === matrix && live.characters.has(id)) continue
        if (live.bodies.has(id)) removeBody3D(source, id)
        const capsule = addFloatingCapsule3D(
          source,
          id,
          { x: world[12]!, y: world[13]!, z: world[14]! },
          settings.floating,
          settings.movement,
        )
        live.characters.set(id, { capsule, distanceSinceStep: 0 })
        if (movement) live.movementFiles.set(id, movement)
        records.set(id, { matrix, description, meshes: [] })
        continue
      }
      if (!region && !components?.body3D) continue
      remaining.delete(id)
      const scale = worldScale(item)
      const body: BodyDescription3D = components?.body3D
        ? readBody3D(components.body3D)
        : { type: 'static', shapes: [] }
      body.shapes = body.shapes.map((shape) => scaled(id, shape, scale))
      if (region) {
        const groups = physicsComponents3D.region3D.parse(components?.region3D ?? {})
        const layer = groups.layer ?? (live.layers.includes('areas') ? 'areas' : 'world')
        body.shapes.push(scaled(id, { ...region, ...groups, layer, sensor: true }, scale, options.grow?.(item)))
      }
      const meshes: Model[] = []
      for (const shape of body.shapes) {
        if (shape.shape !== 'mesh') continue
        meshes.push(colliderModel(options.models, shape.model))
      }
      const description = JSON.stringify([body, meshes.length ? scale.x : 1])
      const matrix = world.join(',')
      const exists = live.bodies.has(id)
      const previous = exists ? records.get(id) : undefined
      const unchanged =
        previous?.description === description && meshes.every((mesh, index) => mesh === previous.meshes[index])
      if (unchanged && previous.matrix === matrix) continue
      const position = { x: world[12]!, y: world[13]!, z: world[14]! }
      const turn = rotation(item, scale)
      if (unchanged) placeBody3D(source, id, position, turn)
      else {
        if (exists) removeBody3D(source, id)
        addBody3D(source, id, body, position, turn, options.models, scale.x)
      }
      records.set(id, { description, matrix, meshes })
    }
    for (const id of remaining) {
      if (live.bodies.has(id)) removeBody3D(source, id)
      records.delete(id)
    }
  }
}
