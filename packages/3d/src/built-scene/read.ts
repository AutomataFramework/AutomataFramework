import { measuredSky } from './sky.ts'
import { normalize3D } from '@automataframework/core'
import { z as zod } from 'zod'
import { container3D, required, ModelError } from '../glb/read.ts'
import type { BuiltMesh, BuiltScene } from './types.ts'

const appearance = zod.object({
  name: zod.string().optional(),
  condition: zod.enum(['pristine', 'weathered', 'worn']).optional(),
})
const rangeSchema = zod.object({ owner: zod.int().positive().max(65535), count: zod.int().positive().multipleOf(3) })
const metadata = appearance.extend({ ranges: rangeSchema.extend({ region: zod.string().optional() }).array() })
function tangents(positions: Float32Array, uv: Float32Array) {
  const values = new Float32Array(positions.length)
  for (let index = 0; index < positions.length; index += 9) {
    const start = (index / 3) * 2
    const du = uv[start + 2]! - uv[start]!,
      dv = uv[start + 3]! - uv[start + 1]!
    const su = uv[start + 4]! - uv[start]!,
      sv = uv[start + 5]! - uv[start + 1]!
    const determinant = du * sv - dv * su
    function component(axis: number) {
      const offset = index + axis
      const a = positions[offset + 3]! - positions[offset]!,
        b = positions[offset + 6]! - positions[offset]!
      return determinant ? (a * sv - b * dv) / determinant : a
    }
    const { x, y, z } = normalize3D({ x: component(0), y: component(1), z: component(2) })
    values.set([x, y, z, x, y, z, x, y, z], index)
  }
  return values
}
type LightSamples3D = Pick<BuiltMesh, 'sky' | 'bentNormals' | 'paintedLight' | 'cornerOcclusion'>
/**
 * Decodes a built scene into renderable meshes.
 * @param shell - Encoded shell geometry.
 * @param options - Supplementary geometry and lighting inputs.
 */
export function readBuiltScene(
  shell: Uint8Array,
  options: { anatomy?: Uint8Array; light?: LightSamples3D } = {},
): BuiltScene {
  const meshes: BuiltMesh[] = []
  const openSky = options.light?.sky.some(Boolean) ?? false
  let offset = 0
  function append(bytes: Uint8Array, isShell: boolean) {
    const { source, accessor } = container3D(bytes)
    for (const { primitives } of source.meshes) {
      for (const primitive of primitives) {
        const { attributes, indices, mode } = primitive
        const order = accessor(required(indices))
        if (mode !== 4 || source.accessors[indices!]!.type !== 'SCALAR')
          throw new ModelError('Expected indexed triangles.')
        const vertices = required(source.accessors[required(attributes.POSITION)]).count
        if (order.some((index) => !Number.isInteger(index) || index < 0 || index >= vertices))
          throw new ModelError('Invalid vertex index.')
        const { ranges, ...extras } = metadata.parse(primitive.extras)
        const entry = source.materials[primitive.material ?? -1]
        const fallback = appearance.safeParse(entry).data
        const material = extras.name ?? fallback?.name
        const condition = extras.condition ?? fallback?.condition ?? appearance.safeParse(entry?.extras).data?.condition
        if (ranges.reduce((sum, range) => sum + range.count, 0) !== order.length)
          throw new ModelError('Invalid owner ranges.')
        let first = 0
        for (const { owner, count, region } of ranges) {
          function expand(name: string, width: number) {
            const slot = required(attributes[name])
            const description = required(source.accessors[slot])
            if (description.type !== 'VEC' + width || description.count !== vertices)
              throw new ModelError('Invalid ' + name)
            const data = accessor(slot)
            const values = new Float32Array(count * width)
            for (let index = 0; index < count; index++) {
              const start = order[first + index]! * width
              for (let axis = 0; axis < width; axis++) values[index * width + axis] = data[start + axis]!
            }
            return values
          }
          const positions = expand('POSITION', 3),
            normals = expand('NORMAL', 3),
            uv = expand('TEXCOORD_0', 2)
          const mapped = isShell || attributes.TEXCOORD_1 !== undefined
          const sky = options.light?.sky.slice(offset, offset + count) ?? new Uint8Array(count).fill(255)
          measuredSky.set(sky, openSky)
          const bentNormals =
            options.light?.bentNormals.slice(offset * 2, (offset + count) * 2) ?? new Int8Array(count * 2)
          if (!options.light) for (let index = 1; index < bentNormals.length; index += 2) bentNormals[index] = 127
          meshes.push({
            ...(material !== undefined && { material }),
            ...(condition && { condition }),
            positions,
            normals,
            uv,
            ...(isShell && region && { lightmapRegion: region }),
            ...(!isShell && { probePivot3D: 'vertices' as const }),
            lightmapUV: mapped ? expand('TEXCOORD_1', 2) : new Float32Array(count * 2),
            ...(options.light?.cornerOcclusion && {
              cornerOcclusion: options.light.cornerOcclusion.slice(offset, offset + count),
            }),
            ...(options.light?.paintedLight && {
              paintedLight: options.light.paintedLight.slice(offset * 3, (offset + count) * 3),
            }),
            sky,
            bentNormals,
            owner,
            tangents: tangents(positions, uv),
          })
          first += count
          offset += count
        }
      }
    }
  }
  append(shell, true)
  if (options.anatomy) append(options.anatomy, false)
  if (!meshes.length) throw new ModelError('Missing built meshes.')
  if (
    options.light &&
    (options.light.sky.length !== offset ||
      options.light.bentNormals.length !== offset * 2 ||
      (options.light.cornerOcclusion && options.light.cornerOcclusion.length !== offset) ||
      (options.light.paintedLight && options.light.paintedLight.length !== offset * 3))
  )
    throw new ModelError('Lighting does not match the built vertices.')
  return { meshes }
}
