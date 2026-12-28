import { z } from 'zod'
import { attachment } from '../geometry/attachment.ts'
import {
  repeat,
  clampToEdge,
  mirroredRepeat,
  signedByte,
  unsignedByte,
  signedShort,
  unsignedShort,
  unsignedInt,
  componentTypes,
} from './constants.ts'

const index = z.int().nonnegative()
const vector = z.tuple([z.number(), z.number(), z.number()])
const four = z.tuple([z.number(), z.number(), z.number(), z.number()])
const extensions = z.record(z.string(), z.unknown()).optional()
const wrap = z.union([z.literal(repeat), z.literal(clampToEdge), z.literal(mirroredRepeat)]).default(repeat)
const primitive = z.looseObject({
  attributes: z.record(z.string(), index),
  targets: z.array(z.record(z.string(), index)).optional(),
  indices: index.optional(),
  mode: index.default(4),
  material: index.optional(),
  extensions,
})
export const bakedModel = attachment<object, true>()
const bakeStamp = z.object({
  asset: z.object({
    generator: z.literal('automata bake'),
    extras: z.object({ automataBake: z.object({ format: z.literal([1, 2]) }) }),
  }),
})
const schema = z.looseObject({
  asset: z.object({ version: z.string() }),
  extensionsRequired: z.array(z.string()).default([]),
  buffers: z.array(z.object({ byteLength: index, uri: z.string().optional() })).default([]),
  bufferViews: z
    .array(
      z.object({
        buffer: index,
        byteOffset: index.default(0),
        byteLength: index,
        byteStride: index.optional(),
        extensions,
      }),
    )
    .default([]),
  accessors: z
    .array(
      z.looseObject({
        bufferView: index,
        byteOffset: index.default(0),
        count: z.int().positive(),
        type: z.enum(['SCALAR', 'VEC2', 'VEC3', 'VEC4', 'MAT4']),
        componentType: index,
        normalized: z.boolean().default(false),
        sparse: z.never().optional(),
      }),
    )
    .default([]),
  meshes: z.array(z.object({ primitives: z.array(primitive), extras: z.unknown().optional() })).default([]),
  nodes: z
    .array(
      z.looseObject({
        mesh: index.optional(),
        skin: index.optional(),
        children: z.array(index).default([]),
        translation: vector.optional(),
        rotation: four.optional(),
        scale: vector.optional(),
        matrix: z.array(z.number()).length(16).optional(),
      }),
    )
    .default([]),
  scenes: z.array(z.object({ nodes: z.array(index).default([]) })).default([]),
  scene: index.optional(),
  skins: z.array(z.looseObject({ joints: z.array(index), inverseBindMatrices: index.optional() })).default([]),
  animations: z
    .array(
      z.looseObject({
        channels: z.array(
          z.looseObject({ sampler: index, target: z.looseObject({ path: z.string(), node: index.optional() }) }),
        ),
        samplers: z.array(z.looseObject({ input: index, output: index })),
      }),
    )
    .default([]),
  materials: z
    .array(
      z.looseObject({
        normalTexture: z.object({ index }).optional(),
        occlusionTexture: z.object({ index }).optional(),
        pbrMetallicRoughness: z
          .object({
            metallicRoughnessTexture: z.object({ index }).optional(),
            baseColorFactor: four.optional(),
            baseColorTexture: z.object({ index, texCoord: index.default(0), extensions }).optional(),
          })
          .optional(),
      }),
    )
    .default([]),
  textures: z.array(z.object({ source: index, sampler: index.optional() })).default([]),
  samplers: z.array(z.object({ wrapS: wrap, wrapT: wrap })).default([]),
  images: z
    .array(z.object({ uri: z.string().optional(), mimeType: z.string().optional(), bufferView: index.optional() }))
    .default([]),
})

export class ModelError extends Error {}
export function required<Value>(value: Value | undefined): Value {
  if (value === undefined) throw new ModelError('references missing data')
  return value
}
function chunks(bytes: Uint8Array) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const word = (offset: number) => data.getUint32(offset, true)
  if (bytes.length < 12 || word(0) !== 0x46546c67) throw new ModelError('is not a binary glTF model')
  if (word(4) !== 2) throw new ModelError('needs glTF version 2')
  if (word(8) !== bytes.length) throw new ModelError('has the wrong file length')
  let offset = 12
  function chunk(type: number) {
    if (offset + 8 > bytes.length || word(offset + 4) !== type) throw new ModelError('is missing a model chunk')
    const length = word(offset)
    offset += 8
    if (length % 4 || offset + length > bytes.length) throw new ModelError('has a damaged chunk')
    const part = bytes.subarray(offset, offset + length)
    offset += length
    return part
  }
  const json: unknown = JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(chunk(0x4e4f534a)))
  const result = schema.safeParse(json)
  if (!result.success) {
    const meshes = schema.pick({ meshes: true }).safeParse(json)
    const invalid = new Set(
      result.error.issues.filter(({ path }) => path[0] === 'accessors').map(({ path }) => path[1]),
    )
    if (
      meshes.success &&
      meshes.data.meshes.some(({ primitives }) =>
        primitives.some(({ attributes }) => '_REGION' in attributes && invalid.has(attributes['_REGION'])),
      )
    )
      throw new ModelError('has invalid _REGION data')
    throw result.error
  }
  const parsed = result.data
  if (bakeStamp.safeParse(json).success) bakedModel.set(parsed, true)
  const binary = offset < bytes.length ? chunk(0x004e4942) : new Uint8Array()
  if (offset !== bytes.length) throw new ModelError('has unexpected extra data')
  return { parsed, binary }
}
export function container3D(bytes: Uint8Array) {
  const { parsed: source, binary } = chunks(bytes)
  if (source.asset.version !== '2.0') throw new ModelError('needs glTF version 2')
  const unsupported = source.extensionsRequired.find((name) => name !== 'KHR_gaussian_splatting')
  if (unsupported) throw new ModelError('requires the unsupported extension ' + unsupported)
  if ([...source.buffers, ...source.images].some((entry) => entry.uri !== undefined))
    throw new ModelError('uses outside files')
  const length = source.buffers[0]?.byteLength ?? 0
  if (source.buffers.length > 1 || length > binary.length || binary.length - length > 3)
    throw new ModelError('has a damaged binary buffer')
  const views = source.bufferViews.map((view) => {
    if (view.extensions?.EXT_meshopt_compression || view.extensions?.KHR_meshopt_compression)
      throw new ModelError('uses meshopt compression')
    if (view.buffer !== 0 || view.byteOffset + view.byteLength > length)
      throw new ModelError('reads outside its buffer')
    return binary.subarray(view.byteOffset, view.byteOffset + view.byteLength)
  })
  const cache = new Map<number, number[]>()
  function accessor(slot: number) {
    const cached = cache.get(slot)
    if (cached) return cached
    const { bufferView, byteOffset, count, type, componentType, normalized } = required(source.accessors[slot])
    const view = required(views[bufferView])
    const data = new DataView(view.buffer, view.byteOffset, view.length)
    const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type]
    const size = componentType <= unsignedByte ? 1 : componentType <= unsignedShort ? 2 : 4
    if (!componentTypes.includes(componentType) || (normalized && size === 4))
      throw new ModelError('uses an unsupported number format')
    const width = components * size
    const stride = source.bufferViews[bufferView]!.byteStride ?? width
    if (stride < width || stride % size || byteOffset + (count - 1) * stride + width > view.length)
      throw new ModelError('reads outside its data')
    const values: number[] = []
    for (let row = 0; row < count; row++) {
      const start = byteOffset + row * stride
      for (let offset = start; offset < start + width; offset += size) {
        if (componentType === signedByte || componentType === signedShort) {
          const signed = size === 1 ? data.getInt8(offset) : data.getInt16(offset, true)
          values.push(normalized ? Math.max(-1, signed / (size === 1 ? 127 : 32767)) : signed)
          continue
        }
        const value =
          size === 1
            ? data.getUint8(offset)
            : size === 2
              ? data.getUint16(offset, true)
              : componentType === unsignedInt
                ? data.getUint32(offset, true)
                : data.getFloat32(offset, true)
        if (!Number.isFinite(value)) throw new ModelError('contains an invalid number')
        values.push(normalized ? value / (size === 1 ? 255 : 65535) : value)
      }
    }
    cache.set(slot, values)
    return values
  }
  for (const skin of source.skins) {
    for (const joint of skin.joints) required(source.nodes[joint])
    if (skin.inverseBindMatrices !== undefined) accessor(skin.inverseBindMatrices)
  }
  for (const animation of source.animations) {
    for (const channel of animation.channels) {
      required(animation.samplers[channel.sampler])
      if (channel.target.node !== undefined) required(source.nodes[channel.target.node])
    }
    for (const sampler of animation.samplers) {
      accessor(sampler.input)
      accessor(sampler.output)
    }
  }
  return { source, accessor, views }
}
