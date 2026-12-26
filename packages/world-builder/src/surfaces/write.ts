import type { SurfaceSpan3D } from './types.ts'
import { unsignedInt, float32 } from '../codecs/gltf.ts'
function pack(json: unknown, binary: Buffer) {
  const text = Buffer.from(JSON.stringify(json))
  const length = Math.ceil(text.length / 4) * 4
  const output = Buffer.alloc(28 + length + binary.length, 32)
  output.write('glTF')
  output.writeUInt32LE(2, 4)
  output.writeUInt32LE(output.length, 8)
  output.writeUInt32LE(length, 12)
  output.write('JSON', 16)
  text.copy(output, 20)
  output.writeUInt32LE(binary.length, 20 + length)
  output.writeUInt32LE(0x004e4942, 24 + length)
  binary.copy(output, 28 + length)
  return new Uint8Array(output)
}
export function writeShell(
  spans: (SurfaceSpan3D & { normals?: number[]; tag?: string })[],
  charts: Map<string, number[]> | undefined,
  owners: Record<string, number>,
  instances?: unknown,
) {
  const parts: Buffer[] = []
  const bufferViews: { buffer: number; byteLength: number; byteOffset: number }[] = []
  const accessors: object[] = []
  let byteLength = 0
  function add(values: number[], width: number, bounds = false) {
    const bytes = Buffer.alloc(values.length * 4)
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity]
    values.forEach((value, index) => {
      if (width === 1) bytes.writeUInt32LE(value, index * 4)
      else bytes.writeFloatLE(value, index * 4)
      if (bounds) {
        const axis = index % 3
        min[axis] = Math.min(min[axis]!, Math.fround(value))
        max[axis] = Math.max(max[axis]!, Math.fround(value))
      }
    })
    const bufferView = bufferViews.length
    bufferViews.push({ buffer: 0, byteLength: bytes.length, byteOffset: byteLength })
    parts.push(bytes)
    byteLength += bytes.length
    accessors.push({
      bufferView,
      componentType: width === 1 ? unsignedInt : float32,
      count: values.length / width,
      type: width === 1 ? 'SCALAR' : 'VEC' + width,
      ...(bounds ? { min, max } : {}),
    })
    return bufferView
  }
  const groups = Map.groupBy(spans, (span) => span.material + ':' + span.condition)
  const materials: object[] = []
  const primitives = [...groups.values()].map((group) => {
    const { material: name, condition } = group[0]!
    const material = materials.length
    materials.push({ name, extras: { condition } })
    const ranges = group.map(({ owner, id, region, points, tag }) => ({ tag, owner, id, region, count: points.length }))
    const positions = group.flatMap((span) => span.points.flatMap(({ x, y, z }) => [x, y, z]))
    const normals = group.flatMap(
      ({ points, normal, normals: supplied }) => supplied ?? points.flatMap(() => [normal.x, normal.y, normal.z]),
    )
    const attributes = {
      POSITION: add(positions, 3, true),
      NORMAL: add(normals, 3),
      TEXCOORD_0: add(
        group.flatMap((span) => span.uv),
        2,
      ),
      ...(charts && {
        TEXCOORD_1: add(
          group.flatMap((span) => charts.get(span.id)!),
          2,
        ),
      }),
    }
    return {
      material,
      attributes,
      indices: add(
        Array.from({ length: positions.length / 3 }, (_, index) => index),
        1,
      ),
      extras: { ranges, name, condition },
    }
  })
  return pack(
    {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives }],
      materials,
      extras: { owners, instances },
      accessors,
      bufferViews,
      buffers: [{ byteLength }],
    },
    Buffer.concat(parts),
  )
}
