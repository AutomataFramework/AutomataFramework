import { resolveScene, type Scene3D, type SceneObject } from '@automataframework/3d/scene'
import { contentValue, withIds } from '@automataframework/core'
import { pathsKind, createBlockers } from '@automataframework/extensions/paths'
import type { BodyDescription3D } from '@automataframework/physics/kinds'
import { z } from 'zod'
import { sectorPresentation } from '../occlusion/index.ts'
import { createPathMap3D } from '../agents/paths.ts'

const vector = z.object({ x: z.number(), y: z.number(), z: z.number() })
const revision = z.string().regex(/^[a-f0-9]{64}$/)
const identifier = z.string().min(1)
const named = z.looseObject({ id: identifier })
const clearance = z.object({ width: z.number().positive(), height: z.number().positive() })
const point = z.tuple([z.number(), z.number()])
const worldFile = z.object({
  id: identifier,
  revision,
  start: identifier,
  reach: z.array(identifier),
  // A bake keeps the format it was written in.
  paths: z.unknown().transform((paths) => contentValue(pathsKind, paths)),
  positions3D: z.array(vector),
  clearances: z.array(clearance),
  owners: z.record(identifier, z.int().positive()),
  sectors: z.array(
    named.extend({
      walkable: z.boolean(),
      loop2D: z.array(point),
      ceilingOwner: z.int().positive().optional(),
      holes2D: z.array(z.array(point)).optional(),
      triangles: z.array(z.array(z.object({ point2D: point, floor: z.number(), ceiling: z.number() })).length(3)),
      region: identifier,
    }),
  ),
  walls: z.array(named.extend({ owner: z.int().positive() })),
  portals: z.array(
    named.extend({
      from: identifier,
      to: identifier,
      a2D: point,
      b2D: point,
      bottom: z.number(),
      top: z.number(),
      walkable: z.boolean(),
      fade: z.boolean(),
      door: z.object({ closed: z.boolean() }).optional(),
      clearance,
      position3D: vector,
    }),
  ),
  regions: z.array(named.extend({ dependencies: z.array(identifier), sectors: z.array(identifier) })),
  routes: z.record(identifier, z.array(identifier)),
  lightAreas: z.array(named.extend({ sectors: z.array(identifier), lightArea3D: z.object({ lighting: identifier }) })),
  stations: z.array(named),
})
const layer = z.enum(['world', 'props'])
const hull = z.object({
  shape: z.literal('hull'),
  layer,
  points3D: z.array(vector).min(4).max(64),
  ground: identifier.optional(),
})
const shape = z.discriminatedUnion('shape', [
  hull,
  z.object({
    shape: z.literal('capsule'),
    layer,
    position3D: vector,
    height: z.number().positive(),
    radius: z.number().positive(),
  }),
  z.object({
    shape: z.literal('box'),
    layer,
    position3D: vector,
    size3D: vector,
    rotation3D: vector.extend({ w: z.number() }),
  }),
])
const colliderFile = z.object({
  revision,
  bodies: z.array(z.object({ id: identifier, fadeable: z.boolean(), shapes: z.array(shape).min(1) })),
})
function decode(value: unknown) {
  return typeof value === 'string' ? JSON.parse(value) : value
}
const nameShapes = withIds('shape')
/**
 * Decodes a built world and its collision data.
 * @param source - World data.
 * @param colliders - Collider data.
 * @param objects - Additional scene objects.
 */
export function readBuiltWorld(source: unknown, colliders: unknown, objects: SceneObject[] = []) {
  const world = worldFile.parse(decode(source))
  const file = colliderFile.parse(decode(colliders))
  if (file.revision !== world.revision) throw new Error('The colliders belong to another world revision.')
  if (world.paths.graph?.edges.length !== world.clearances.length) throw new Error('Give every path edge clearance.')
  const map = createPathMap3D(world.paths, world.positions3D)
  map.sectors = new Set(world.sectors.filter((sector) => sector.walkable).map((sector) => sector.id))
  const start = map.places.get(world.start)
  if (start === undefined) throw new Error('Missing world start.')
  const position = world.positions3D[start]!
  const bodies = file.bodies.map(({ id, fadeable, shapes }) => {
    const body3D = { type: 'static', shapes: nameShapes(shapes) } as BodyDescription3D
    return { id, fadeable, body3D }
  })
  const sceneFile: Scene3D = {
    format: 2,
    id: world.id,
    kind: 'scene3D',
    objects: [
      ...bodies.map(({ id, fadeable, body3D }) => ({
        id,
        tags: fadeable ? ['fadeable'] : ['keep'],
        components: { body3D },
      })),
      { id: 'start', position3D: { ...position, y: position.y + 1 }, components: { start3D: {} } },
      ...objects,
    ],
  }
  const scene = resolveScene(sceneFile)
  return {
    ...world,
    prepareOcclusion: sectorPresentation(sceneFile, world),
    bodies,
    map,
    blockers: createBlockers(world.paths),
    scene,
    sceneFile,
    areas: scene.objects.filter((item) => item.components?.area3D),
  }
}
/** Combines decoded world geometry, scene objects and portals. */
export type BuiltWorld = ReturnType<typeof readBuiltWorld>
