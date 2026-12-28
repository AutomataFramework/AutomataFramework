import { clamp, type Manifest } from '@automataframework/core'
import { z } from 'zod'
import { type Model, readPrimitives3D, readGlb } from './model.ts'
import { bakedModel, ModelError, required } from '../glb/read.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
import { signedByte, unsignedByte, signedShort, unsignedShort, float32, indexFormats } from '../glb/constants.ts'
import { attachment } from '../geometry/attachment.ts'
export const cloudSkin = attachment<object, number>()
const extension = 'KHR_gaussian_splatting'
const settings = z.object({
  kernel: z.literal('ellipse'),
  colorSpace: z.enum(['lin_rec709_display', 'srgb_rec709_display']),
  projection: z.literal('perspective').optional(),
  sortingMethod: z.literal('cameraDistance').optional(),
})
type Primitive = Model['source']['meshes'][number]['primitives'][number]
function points(
  { source, accessor }: Omit<Model, 'meshes'>,
  primitive: Primitive,
  matrix: Matrix4,
  _mesh: Model['source']['meshes'][number],
  skinIndex?: number,
) {
  const raw = primitive.extensions?.[extension]
  if (raw === undefined) return
  const parsed = settings.safeParse(raw)
  if (!parsed.success)
    throw new ModelError('needs an ellipse kernel, display colours, perspective projection and camera distance sorting')
  const attributes = primitive.attributes
  if (attributes.JOINTS_1 !== undefined || attributes.WEIGHTS_1 !== undefined)
    throw new ModelError('needs at most four joints per point')
  const count = required(source.accessors[required(attributes.POSITION)]).count
  let indices: number[] | undefined
  if (primitive.indices !== undefined) {
    const entry = required(source.accessors[primitive.indices])
    if (entry.type !== 'SCALAR' || entry.normalized || !indexFormats.includes(entry.componentType))
      throw new ModelError('has invalid point indices')
    indices = accessor(primitive.indices)
    if (indices.some((index) => index >= count)) throw new ModelError('has a point index outside its data')
  }
  function read(name: string, type: string, formats = [float32], normalize: boolean | 'either' = true) {
    const slot = required(attributes[name])
    const entry = source.accessors[slot]
    if (
      entry?.type !== type ||
      entry.count !== count ||
      !formats.includes(entry.componentType) ||
      (entry.componentType !== float32 && normalize !== 'either' && entry.normalized !== normalize)
    )
      throw new ModelError('has invalid ' + name + ' data')
    const values = accessor(slot)
    if (!indices) return values
    const width = values.length / count
    return indices.flatMap((index) => values.slice(index * width, (index + 1) * width))
  }
  const positions = read('POSITION', 'VEC3')
  const rotations = read(extension + ':ROTATION', 'VEC4', [float32, signedByte, signedShort])
  const scales = read(extension + ':SCALE', 'VEC3', [float32, unsignedByte, unsignedShort], 'either')
  let opacity = read(extension + ':OPACITY', 'SCALAR', [float32, unsignedByte, unsignedShort])
  const invalid = opacity.findIndex(
    (value, point) =>
      value < 0 || value > 1 || scales[point * 3]! < 0 || scales[point * 3 + 1]! < 0 || scales[point * 3 + 2]! < 0,
  )
  if (invalid >= 0) throw new ModelError('has invalid splat opacity or size at point ' + invalid)
  // The regional mesh baker wrote 0.88 for every point to soften its old cutout, even on opaque cloth.
  if (
    bakedModel.get(source) &&
    attributes['_REGION'] !== undefined &&
    opacity.every((value) => value === Math.fround(0.88))
  )
    opacity = opacity.map(() => 1)
  const colours = read(extension + ':SH_DEGREE_0_COEF_0', 'VEC3').map((value) => {
    const channel = clamp(0.5 + 0.28209479177387814 * value, 0, 1)
    if (parsed.data.colorSpace === 'srgb_rec709_display') return channel
    return channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055
  })
  const skin =
    attributes.JOINTS_0 !== undefined || attributes.WEIGHTS_0 !== undefined
      ? {
          joints: read('JOINTS_0', 'VEC4', [unsignedByte, unsignedShort], false),
          weights: read('WEIGHTS_0', 'VEC4', [float32, unsignedByte, unsignedShort]),
        }
      : {}
  const cloth = ['_CLOTH_PARTICLES', '_CLOTH_WEIGHTS', '_CLOTH_TRIANGLE'].some((key) => attributes[key] !== undefined)
    ? {
        joints: read('_CLOTH_PARTICLES', 'VEC4', [unsignedByte], false),
        weights: read('_CLOTH_WEIGHTS', 'VEC4'),
        triangles: read('_CLOTH_TRIANGLE', 'VEC4'),
      }
    : undefined
  if (cloth)
    for (let i = 0; i < cloth.triangles.length; i += 4) {
      const triangle = cloth.triangles[i]!
      let sum = 0
      for (let j = 1; j <= 3; j++) {
        const share = cloth.triangles[i + j]!
        if (share < 0) throw new ModelError('has negative barycentric weights')
        sum += share
      }
      if (!Number.isInteger(triangle) || triangle < 0 || Math.abs(sum - 1) > 1e-5)
        throw new ModelError('has invalid cloth triangle data')
    }
  const result = {
    count: indices?.length ?? count,
    positions,
    rotations,
    scales,
    opacity,
    colours,
    matrix,
    ...skin,
    ...(attributes['_REGION'] !== undefined && {
      regions: new Uint8Array(read('_REGION', 'SCALAR', [unsignedByte], false)),
    }),
    ...(attributes['_ATLAS_UV'] !== undefined && { atlasUV: new Float32Array(read('_ATLAS_UV', 'VEC2')) }),
    ...(attributes['_COVERED'] !== undefined && {
      covered: new Uint8Array(read('_COVERED', 'SCALAR', [unsignedByte], false)),
    }),
    ...(primitive.extras !== undefined && { extras: primitive.extras }),
    ...(cloth && { cloth }),
  }
  if (skinIndex !== undefined) cloudSkin.set(result, skinIndex)
  return result
}
/** Stores decoded splat attributes. */
export type Splats = NonNullable<ReturnType<typeof points>>
/**
 * Parses splat data and reports format errors.
 * @param file - Source path for diagnostics.
 * @param bytes - Encoded splats.
 */
export function readSplats(file: string, bytes: Uint8Array) {
  const result = readPrimitives3D<Splats>(file, bytes, 0, points)
  if (!result.ok) return result
  const { meshes: splats, ...container } = result.value
  return { ok: true as const, value: { ...container, splats } }
}
/**
 * Decodes a model according to its asset descriptor.
 * @param asset - Model asset metadata.
 * @param bytes - Asset contents.
 */
export function readModel(asset: Manifest['assets'][number], bytes: Uint8Array) {
  const splat = (asset.surface ?? 'mesh') === 'splat'
  const result = splat ? readSplats(asset.path, bytes) : readGlb(asset.path, bytes)
  if (result.ok) return result
  const problem = result.problems[0]!
  if (problem.message === asset.path + (splat ? ' has no splats in it.' : ' has no triangle mesh.')) {
    problem.fix =
      (splat ? 'Run `automata bake`, or set "surface": "mesh"' : 'Export triangles, or set "surface": "splat"') +
      ' for ' +
      asset.id +
      ' in automata.json.'
  }
  return result
}
