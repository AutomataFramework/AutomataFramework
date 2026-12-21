import { readGlb3D, type Mesh3D } from '@automataframework/3d/scene'
import { z as schema } from 'zod'
const tuple = schema.tuple([schema.number(), schema.number(), schema.number()])
const point = schema.object({ x: schema.number(), y: schema.number(), z: schema.number() })
const collisionSchema = schema.discriminatedUnion('kind', [
  schema.object({ kind: schema.literal('box'), size: tuple, center: tuple, angle: schema.number() }),
  schema.object({
    kind: schema.literal('capsule'),
    radius: schema.number().positive(),
    segment: schema.number().nonnegative(),
    center: tuple,
  }),
  schema.object({ kind: schema.literal('hulls'), hulls: schema.array(schema.array(point).min(4).max(64)).min(1) }),
])
export function placedMeshes3D(bytes: Uint8Array) {
  const model = readGlb3D('placement', bytes)
  if (!model.ok) throw Error('Prepare the placed model again.')
  return model.value.meshes
}
export function placeModel3D(
  { parts, collision, camera: layer }: { parts: Mesh3D[]; collision: unknown; camera: 'world' | 'props' | null },
  origin: [number, number, number],
  turn = 0,
) {
  const angle = (turn * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const transform = (x: number, y: number, z: number) => ({
    x: origin[0] + c * x + s * z,
    y: origin[1] + y,
    z: origin[2] + c * z - s * x,
  })
  const meshes = parts.map(({ positions, indices }) => {
    const result = new Float32Array(indices.length * 3)
    for (const [i, index] of indices.entries()) {
      const offset = index * 3
      const { x, y, z } = transform(positions[offset]!, positions[offset + 1]!, positions[offset + 2]!)
      result.set([x, y, z], i * 3)
    }
    return result
  })
  function shapes() {
    if (!layer) return []
    const shape = collisionSchema.parse(collision)
    if (shape.kind === 'hulls')
      return shape.hulls.map((points) => ({
        shape: 'hull',
        layer,
        points3D: points.map(({ x, y, z }) => transform(x, y, z)),
      }))
    const position3D = transform(...shape.center)
    if (shape.kind === 'capsule')
      return [{ shape: 'capsule', layer, position3D, height: 2 * (shape.radius + shape.segment), radius: shape.radius }]
    const [x, y, z] = shape.size,
      half = (angle - shape.angle) / 2
    return [
      {
        shape: 'box',
        layer,
        position3D,
        size3D: { x, y, z },
        rotation3D: { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) },
      },
    ]
  }
  return { meshes, shapes: shapes() }
}
