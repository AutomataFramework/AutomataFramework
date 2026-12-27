import { compose, transform, type Mesh, type Model } from '@automataframework/3d/scene'
import {
  type Vector3D,
  changeFields,
  cosine,
  cross,
  field,
  normalize3D,
  recordId,
  sine,
  subtract3D,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import type { ShapeDescription3D } from '@automataframework/physics/kinds'
import { z as zod } from 'zod'

export const vector = zod.strictObject({ x: zod.number(), y: zod.number(), z: zod.number() })
const quaternion = vector
  .extend({ w: zod.number() })
  .refine(({ x, y, z, w }) => Math.abs(Math.sqrt(x * x + y * y + z * z + w * w) - 1) <= 0.001, 'Use a unit quaternion')
const metres3D = { unit: 'metre', control: 'vector3D' } as const
export const position = field(vector, { label: 'Position', ...metres3D })
export const optionalPosition = field(vector.optional(), { label: 'Position', ...metres3D })
export const rotation = field(quaternion.optional(), {
  label: 'Rotation',
  unitless: 'A quaternion of length 1',
  control: 'rotation3D',
})
const positive = zod.number().positive('Use a size greater than zero')
export const size = field(zod.strictObject({ x: positive, y: positive, z: positive }), { label: 'Size', ...metres3D })
export const form = <Name extends string>(name: Name) => field(zod.literal(name), { label: 'Shape' })
const fields = {
  id: recordId,
  position3D: position,
  rotation3D: rotation,
  color: field(zod.string().regex(/^#[\da-f]{6}$/i, 'Use #rrggbb'), { label: 'Colour', control: 'colour' }),
  solid: field(zod.boolean().optional(), { label: 'Solid' }),
}
const partSchema = zod.discriminatedUnion(
  'shape',
  [
    zod.strictObject({ ...fields, shape: form('box'), size3D: size }),
    zod.strictObject({ ...fields, shape: form('wedge'), size3D: size }),
    zod.strictObject({
      ...fields,
      shape: form('cylinder'),
      radius: field(positive, { label: 'Radius', unit: 'metre' }),
      height: field(positive, { label: 'Height', unit: 'metre' }),
    }),
  ],
  { error: 'Use box, cylinder or wedge' },
)
export const crafted = zod.strictObject({
  parts: zod.array(partSchema).min(1).max(256, 'Use at most 256 parts').superRefine(uniqueIds),
})
export const nameParts = withIds('part')
/** Describes a piece of constructed geometry. */
export type CraftedPiece = zod.input<typeof crafted>

function solid(part: CraftedPiece['parts'][number]) {
  const points: Vector3D[] = []
  const faces: number[][] = []
  if (part.shape === 'cylinder') {
    for (const y of [-part.height / 2, part.height / 2]) {
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6
        points.push({ x: part.radius * cosine(angle), y, z: part.radius * sine(angle) })
      }
    }
    const ring = Array.from({ length: 12 }, (_, i) => i)
    faces.push(ring, ring.map((i) => i + 12).toReversed())
    for (const i of ring) {
      const next = (i + 1) % 12
      faces.push([i, i + 12, next + 12, next])
    }
  } else {
    const { x, y, z } = part.size3D
    for (const depth of [-z / 2, z / 2]) {
      points.push(
        { x: -x / 2, y: -y / 2, z: depth },
        { x: x / 2, y: -y / 2, z: depth },
        { x: x / 2, y: y / 2, z: depth },
      )
      if (part.shape === 'box') points.push({ x: -x / 2, y: y / 2, z: depth })
    }
    const count = points.length / 2
    const rim = Array.from({ length: count }, (_, i) => i)
    faces.push(
      rim.toReversed(),
      rim.map((i) => i + count),
    )
    for (const i of rim) {
      const next = (i + 1) % count
      faces.push([i, next, next + count, i + count])
    }
  }
  return { points, faces }
}

/**
 * Creates a model and collision shapes from a crafted piece.
 * @param piece - Piece definition.
 * @param name - Name used for diagnostics.
 */
export function craftPiece(
  piece: CraftedPiece,
  name = 'piece',
): {
  model: Model
  shapes: ShapeDescription3D[]
} {
  const result = crafted.safeParse(changeFields({ parts: nameParts })(piece))
  if (!result.success) throw new Error(`Fix "${name}": ${result.error.message}. Remove unknown fields.`)
  const mesh: Mesh = {
    positions: [],
    normals: [],
    coordinates: [],
    colours: [],
    indices: [],
    material: { factor: [1, 1, 1, 1] },
    attributes: {},
  }
  const shapes: ShapeDescription3D[] = []
  for (const part of result.data.parts) {
    const { position3D, rotation3D, shape, color } = part
    const { points, faces } = solid(part)
    const matrix = compose(position3D, rotation3D)
    const vertices = points.map((point) => transform(matrix, point))
    const colour = [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16) / 255)
    for (const face of faces) {
      const [a, b, c] = face.map((index) => vertices[index]!)
      const normal = normalize3D(cross(subtract3D(b!, a!), subtract3D(c!, a!)))
      const start = mesh.positions.length / 3
      for (const index of face) {
        const point = vertices[index]!
        mesh.positions.push(point.x, point.y, point.z)
        mesh.normals.push(normal.x, normal.y, normal.z)
        mesh.colours.push(...colour)
      }
      for (let i = 2; i < face.length; i++) mesh.indices.push(start, start + i - 1, start + i)
    }
    if (part.solid === false) continue
    const placement = { position3D, rotation3D }
    if (shape === 'wedge') shapes.push({ ...placement, shape: 'hull', points3D: points })
    else if (shape === 'box') shapes.push({ ...placement, shape, size3D: part.size3D })
    else shapes.push({ ...placement, shape, radius: part.radius, height: part.height })
  }
  const model: Model = {
    meshes: [mesh],
    views: [],
    accessor() {
      throw new Error('Crafted models store vertices directly.')
    },
    source: {
      asset: { version: '2.0' },
      extensionsRequired: [],
      buffers: [],
      bufferViews: [],
      accessors: [],
      meshes: [],
      nodes: [],
      scenes: [],
      skins: [],
      animations: [],
      materials: [],
      textures: [],
      samplers: [],
      images: [],
    },
  }
  return { model, shapes }
}
