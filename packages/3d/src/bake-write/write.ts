import { joinBytes } from '../bake/bytes.ts'
import type { Model } from '../models/model.ts'
import type { Skin } from '../models/skins.ts'
import type { SplatData } from './splats.ts'
import { unsignedByte, float32 } from '../glb/constants.ts'

/**
 * Builds a joint hierarchy from the nodes used by a skin.
 * @param model - Model containing the nodes.
 * @param skin - Joint bindings to trace.
 */
export function skeleton(model: Model, skin: Skin) {
  const used = new Set(skin.joints.flatMap((joint) => [joint.node, ...joint.ancestors]))
  const indices = [...used].toSorted((a, b) => a - b)
  const slots = new Map(indices.map((node, index) => [node, index + 1]))
  const slot = (node: number) => slots.get(node)!
  const roots = new Set(indices)
  const nodes = indices.map((index) => {
    const { name, translation, rotation, scale, matrix, children } = model.source.nodes[index]!
    const kept = children.filter((child) => used.has(child))
    for (const child of kept) roots.delete(child)
    return { name, translation, rotation, scale, matrix, children: kept.length ? kept.map(slot) : undefined }
  })
  return { nodes, roots: [...roots].map(slot), joints: skin.joints.map((joint) => slot(joint.node)) }
}
/**
 * Computes axis-aligned bounds for packed vertex positions.
 * @param positions - Consecutive x, y and z coordinates.
 */
export function bounds(positions: Float32Array) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  positions.forEach((value, index) => {
    const axis = index % 3
    if (value < min[axis]!) min[axis] = value
    if (value > max[axis]!) max[axis] = value
  })
  return { min, max }
}
/**
 * Packs a glTF JSON object and binary payload into a GLB.
 * @param json - glTF JSON object.
 * @param binary - Bytes for the binary chunk.
 */
export function pack(json: unknown, binary: Uint8Array): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder()
  const text = encoder.encode(JSON.stringify(json))
  const length = text.length + ((4 - (text.length % 4)) % 4)
  const output = new Uint8Array(28 + length + binary.length)
  const view = new DataView(output.buffer)
  output.set(encoder.encode('glTF'))
  view.setUint32(4, 2, true)
  view.setUint32(8, output.length, true)
  view.setUint32(12, length, true)
  output.set(encoder.encode('JSON'), 16)
  output.set(text, 20)
  output.fill(32, 20 + text.length, 20 + length)
  view.setUint32(20 + length, binary.length, true)
  output.set(encoder.encode('BIN\0'), 24 + length)
  output.set(binary, 28 + length)
  return output
}
export function writeGlb(model: Model, skin: Skin | undefined, data: SplatData, mark: (binary: Uint8Array) => unknown) {
  const extras = model.source.extras
  const lattice =
    data.cloth && extras && typeof extras === 'object' && 'automataCloth' in extras
      ? {
          automataCloth: extras.automataCloth,
          ...('automataHairColliders' in extras && { automataHairColliders: extras.automataHairColliders }),
          ...('automataClothColliders' in extras && { automataClothColliders: extras.automataClothColliders }),
        }
      : undefined
  return encode(
    model.meshes.length === 1 && data.regions ? { ...data, extras: model.meshes[0]!.extras } : data,
    skin && { skin, rig: skeleton(model, skin), joints: data.joints, weights: data.weights },
    mark,
    lattice,
  )
}
type StaticSplats = Omit<SplatData, 'joints' | 'weights'> & { extras?: unknown }
/**
 * Encodes static splats for storage.
 * @param data - Splat attributes to pack.
 */
export function writeStaticSplats(data: StaticSplats): Uint8Array {
  return encode(data)
}
function encode(
  data: StaticSplats,
  binding?: { skin: Skin; rig: ReturnType<typeof skeleton>; joints: Uint8Array; weights: Float32Array },
  mark?: (binary: Uint8Array) => unknown,
  extras?: unknown,
) {
  const pieces: Uint8Array[] = []
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number; byteStride?: number }[] = []
  const accessors: { bufferView: number; componentType: number; count: number; type: string }[] = []
  let byteOffset = 0
  function add(values: Float32Array | Uint8Array, type: string, width: number) {
    const floats = values instanceof Float32Array
    // Each vertex attribute must start on a four-byte boundary.
    const padded = !floats && width === 1
    const bytes = new Uint8Array(padded ? values.length * 4 : values.byteLength)
    const view = new DataView(bytes.buffer)
    if (floats) values.forEach((value, index) => view.setFloat32(index * 4, value, true))
    else if (padded) values.forEach((value, index) => view.setUint8(index * 4, value))
    else bytes.set(values)
    const bufferView = bufferViews.length
    bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length, ...(padded && { byteStride: 4 }) })
    pieces.push(bytes)
    byteOffset += bytes.length
    accessors.push({
      bufferView,
      componentType: floats ? float32 : unsignedByte,
      count: values.length / width,
      type,
      ...(bufferView === 0 ? bounds(data.positions) : {}),
    })
    return bufferView
  }
  if (data.regions && data.regions.length * 3 !== data.positions.length)
    throw new RangeError('Expected one region per point.')
  if (data.atlasUV && data.atlasUV.length !== 2 * (data.positions.length / 3))
    throw new RangeError('Expected one atlas UV pair per point.')
  if (data.covered && data.covered.length * 3 !== data.positions.length)
    throw new RangeError('Expected one covering layer per point.')
  const extension = 'KHR_gaussian_splatting'
  const attributes = {
    POSITION: add(data.positions, 'VEC3', 3),
    [extension + ':ROTATION']: add(data.rotations, 'VEC4', 4),
    [extension + ':SCALE']: add(data.scales, 'VEC3', 3),
    [extension + ':OPACITY']: add(data.opacity, 'SCALAR', 1),
    [extension + ':SH_DEGREE_0_COEF_0']: add(data.colours, 'VEC3', 3),
    ...(data.regions && { _REGION: add(data.regions, 'SCALAR', 1) }),
    ...(data.atlasUV && { _ATLAS_UV: add(data.atlasUV, 'VEC2', 2) }),
    ...(data.covered && { _COVERED: add(data.covered, 'SCALAR', 1) }),
    ...(data.cloth && {
      _CLOTH_PARTICLES: add(data.cloth.particles, 'VEC4', 4),
      _CLOTH_WEIGHTS: add(data.cloth.weights, 'VEC4', 4),
      _CLOTH_TRIANGLE: add(data.cloth.triangles, 'VEC4', 4),
    }),
    ...(binding ? { JOINTS_0: add(binding.joints, 'VEC4', 4), WEIGHTS_0: add(binding.weights, 'VEC4', 4) } : {}),
  }
  const { skin, rig } = binding ?? {}
  const skins =
    skin && rig
      ? [
          {
            joints: rig.joints,
            inverseBindMatrices: add(
              new Float32Array(skin.joints.flatMap((joint) => [...joint.inverseBind])),
              'MAT4',
              16,
            ),
          },
        ]
      : undefined
  const binary = joinBytes(pieces)
  const extensions = { [extension]: { kernel: 'ellipse', colorSpace: 'srgb_rec709_display' } }
  return pack(
    {
      extras,
      asset: mark
        ? { version: '2.0', generator: 'automata bake', extras: { automataBake: mark(binary) } }
        : { version: '2.0', extras: { automataBake: { format: 1 } } },
      extensionsUsed: [extension],
      extensionsRequired: [extension],
      buffers: [{ byteLength: binary.length }],
      bufferViews,
      accessors,
      meshes: [{ primitives: [{ mode: 0, attributes, extensions, extras: data.extras }] }],
      nodes: [{ mesh: 0, skin: skin ? 0 : undefined }, ...(rig?.nodes ?? [])],
      scenes: [{ nodes: [0, ...(rig?.roots ?? [])] }],
      scene: 0,
      skins,
    },
    binary,
  )
}
