import type { Problem, Result } from '@automataframework/core'
import { z } from 'zod'
import type { Shape } from '../renderer/renderer.ts'

// A `.glb` read by hand (static meshes only): the 12-byte header, the JSON chunk and the binary chunk. Positions,
// normals, indices, vertex colours, each material's base colour and the nodes' moves, turns and sizes.

const index = z.number().int().nonnegative()
const gltfSchema = z.object({
  asset: z.object({ version: z.string() }),
  scene: index.optional(),
  scenes: z.array(z.object({ nodes: z.array(index).default([]) })).optional(),
  nodes: z
    .array(
      z.object({
        mesh: index.optional(),
        children: z.array(index).default([]),
        translation: z.tuple([z.number(), z.number(), z.number()]).optional(),
        rotation: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
        scale: z.tuple([z.number(), z.number(), z.number()]).optional(),
        matrix: z.array(z.number()).length(16).optional(),
      }),
    )
    .default([]),
  meshes: z
    .array(
      z.object({
        primitives: z.array(
          z.object({
            attributes: z.object({ POSITION: index, NORMAL: index.optional(), COLOR_0: index.optional() }).loose(),
            indices: index.optional(),
            material: index.optional(),
            mode: z.literal(4).optional(),
          }),
        ),
      }),
    )
    .min(1, 'has no mesh in it'),
  materials: z
    .array(
      z.object({
        pbrMetallicRoughness: z.object({ baseColorFactor: z.array(z.number()).length(4).optional() }).optional(),
      }),
    )
    .default([]),
  accessors: z.array(
    z.object({
      bufferView: index,
      byteOffset: z.number().int().nonnegative().default(0),
      componentType: z.union([z.literal(5121), z.literal(5123), z.literal(5125), z.literal(5126)]),
      normalized: z.boolean().default(false),
      count: z.number().int().nonnegative(),
      type: z.enum(['SCALAR', 'VEC3', 'VEC4']),
    }),
  ),
  bufferViews: z.array(
    z.object({
      buffer: index,
      byteOffset: z.number().int().nonnegative().default(0),
      byteLength: z.number().int().nonnegative(),
      byteStride: z.number().int().positive().optional(),
    }),
  ),
})
type Gltf = z.infer<typeof gltfSchema>

const fail = (file: string, message: string): Result<never> => ({
  ok: false,
  problems: [{ file, line: 1, message: `${file} ${message}.`, fix: `Export ${file} again as a .glb file.` } as Problem],
})

const sizes = { SCALAR: 1, VEC3: 3, VEC4: 4 } as const
const bytesOf = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 } as const

/** One accessor's numbers, `count` times its type's size, read from the binary chunk. */
function read(gltf: Gltf, bin: DataView, which: number): number[] {
  const accessor = gltf.accessors[which]
  const view = accessor && gltf.bufferViews[accessor.bufferView]
  if (!accessor || !view) throw new Error('points at data that is not there')
  const width = sizes[accessor.type]
  const bytes = bytesOf[accessor.componentType]
  const stride = view.byteStride ?? width * bytes
  const start = view.byteOffset + accessor.byteOffset
  if (start + stride * (accessor.count - 1) + width * bytes > bin.byteLength) throw new Error('is cut short')
  const out: number[] = []
  for (let i = 0; i < accessor.count; i += 1)
    for (let k = 0; k < width; k += 1) {
      const at = start + i * stride + k * bytes
      const raw =
        accessor.componentType === 5126
          ? bin.getFloat32(at, true)
          : accessor.componentType === 5125
            ? bin.getUint32(at, true)
            : accessor.componentType === 5123
              ? bin.getUint16(at, true)
              : bin.getUint8(at)
      const scale = accessor.normalized ? (accessor.componentType === 5123 ? 65535 : 255) : 1
      out.push(accessor.componentType === 5126 ? raw : raw / (accessor.type === 'SCALAR' ? 1 : scale))
    }
  return out
}

type M = number[]
const multiply = (a: M, b: M): M =>
  Array.from({ length: 16 }, (_, i) => {
    const [col, row] = [Math.floor(i / 4), i % 4]
    return [0, 1, 2, 3].reduce((sum, k) => sum + (a[k * 4 + row] ?? 0) * (b[col * 4 + k] ?? 0), 0)
  })
function local(node: Gltf['nodes'][number]): M {
  if (node.matrix) return node.matrix
  const [qx, qy, qz, qw] = node.rotation ?? [0, 0, 0, 1]
  const [sx, sy, sz] = node.scale ?? [1, 1, 1]
  const [tx, ty, tz] = node.translation ?? [0, 0, 0]
  return [
    (1 - 2 * (qy * qy + qz * qz)) * sx,
    2 * (qx * qy + qz * qw) * sx,
    2 * (qx * qz - qy * qw) * sx,
    0,
    2 * (qx * qy - qz * qw) * sy,
    (1 - 2 * (qx * qx + qz * qz)) * sy,
    2 * (qy * qz + qx * qw) * sy,
    0,
    2 * (qx * qz + qy * qw) * sz,
    2 * (qy * qz - qx * qw) * sz,
    (1 - 2 * (qx * qx + qy * qy)) * sz,
    0,
    tx,
    ty,
    tz,
    1,
  ]
}

/** Every mesh the scene shows, moved by its nodes, in one shape. */
function gather(gltf: Gltf, bin: DataView): Shape {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const visit = (node: number, parent: M, depth: number): void => {
    const own = gltf.nodes[node]
    if (!own || depth > 32) throw new Error('has nodes that point at nodes that are not there')
    const matrix = multiply(parent, local(own))
    const mesh = own.mesh === undefined ? undefined : gltf.meshes[own.mesh]
    for (const primitive of mesh?.primitives ?? []) {
      const first = positions.length / 3
      const at = read(gltf, bin, primitive.attributes.POSITION)
      const count = at.length / 3
      const normal =
        primitive.attributes.NORMAL === undefined ? undefined : read(gltf, bin, primitive.attributes.NORMAL)
      const colour =
        primitive.attributes.COLOR_0 === undefined ? undefined : read(gltf, bin, primitive.attributes.COLOR_0)
      const colourWidth = colour ? colour.length / count : 0
      const base = gltf.materials[primitive.material ?? -1]?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]
      const m = (i: number): number => matrix[i] ?? 0
      for (let i = 0; i < count; i += 1) {
        const [px, py, pz] = [at[i * 3] ?? 0, at[i * 3 + 1] ?? 0, at[i * 3 + 2] ?? 0]
        positions.push(
          m(0) * px + m(4) * py + m(8) * pz + m(12),
          m(1) * px + m(5) * py + m(9) * pz + m(13),
          m(2) * px + m(6) * py + m(10) * pz + m(14),
        )
        const [nx, ny, nz] = normal ? [normal[i * 3] ?? 0, normal[i * 3 + 1] ?? 1, normal[i * 3 + 2] ?? 0] : [0, 1, 0]
        normals.push(
          m(0) * nx + m(4) * ny + m(8) * nz,
          m(1) * nx + m(5) * ny + m(9) * nz,
          m(2) * nx + m(6) * ny + m(10) * nz,
        )
        for (let k = 0; k < 3; k += 1) colors.push((colour?.[i * colourWidth + k] ?? 1) * (base[k] ?? 1))
      }
      const order =
        primitive.indices === undefined
          ? Array.from({ length: count }, (_, i) => i)
          : read(gltf, bin, primitive.indices)
      if (order.some((n) => n >= count)) throw new Error('has triangles that point at corners that are not there')
      for (const n of order) indices.push(first + n)
    }
    for (const child of own.children) visit(child, matrix, depth + 1)
  }
  const roots = gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? gltf.nodes.map((_, i) => i)
  const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  for (const root of roots) visit(root, still, 0)
  if (indices.length === 0) throw new Error('has no triangles to draw')
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  }
}

/**
 * Reads a `.glb` into one shape to draw, or says in plain words what is wrong with the file, as other content
 * mistakes are said.
 */
export function readGlb(file: string, data: ArrayBuffer): Result<Shape> {
  const view = new DataView(data)
  if (data.byteLength < 12 || view.getUint32(0, true) !== 0x46546c67)
    return fail(file, 'is not a glTF model: it does not start the way a .glb file does')
  if (view.getUint32(4, true) !== 2) return fail(file, 'is an old glTF model (not version 2)')
  if (view.getUint32(8, true) > data.byteLength) return fail(file, 'is cut short')
  const chunks: { type: number; body: DataView }[] = []
  for (let at = 12; at + 8 <= data.byteLength;) {
    const length = view.getUint32(at, true)
    if (at + 8 + length > data.byteLength) return fail(file, 'is cut short')
    chunks.push({ type: view.getUint32(at + 4, true), body: new DataView(data, at + 8, length) })
    at += 8 + length
  }
  const json = chunks.find((chunk) => chunk.type === 0x4e4f534a)
  if (!json) return fail(file, 'has no description of its model in it')
  let parsed: unknown
  try {
    parsed = JSON.parse(new TextDecoder().decode(json.body))
  } catch {
    return fail(file, 'has a damaged description of its model')
  }
  const checked = gltfSchema.safeParse(parsed)
  if (!checked.success) {
    const issue = checked.error.issues[0]
    const where = issue?.path.join('.') ?? ''
    return fail(file, issue?.message.startsWith('has ') ? issue.message : `has a part it cannot read (${where})`)
  }
  const bin = chunks.find((chunk) => chunk.type === 0x004e4942)?.body ?? new DataView(new ArrayBuffer(0))
  try {
    return { ok: true, value: gather(checked.data, bin) }
  } catch (error) {
    return fail(file, error instanceof Error ? error.message : 'cannot be read')
  }
}
