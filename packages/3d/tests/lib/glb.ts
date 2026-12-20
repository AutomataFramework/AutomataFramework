import { crc32, deflateSync } from 'node:zlib'
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value)
  return bytes
}
function chunk(name: string, data: Uint8Array) {
  const body = Buffer.concat([Buffer.from(name), data])
  return Buffer.concat([word(data.length), body, word(crc32(body))])
}
export const image = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', Buffer.concat([word(2), word(2), Buffer.from([8, 2, 0, 0, 0])])),
  chunk('IDAT', deflateSync(Buffer.from([0, 255, 0, 0, 0, 255, 0, 0, 0, 0, 255, 255, 255, 255]))),
  chunk('IEND', Buffer.alloc(0)),
])
export function crate(skinned = false) {
  const pieces: Buffer[] = []
  const bufferViews: { buffer: number; byteLength: number; byteOffset: number }[] = []
  const accessors: { type: string; bufferView: number; count: number; componentType: number; normalized: boolean }[] =
    []
  function append(bytes: Buffer) {
    const slot = bufferViews.push({ buffer: 0, byteLength: bytes.length, byteOffset: Buffer.concat(pieces).length }) - 1
    pieces.push(bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4))
    return slot
  }
  function add(type: string, count: number, values: number[], componentType = 5126, normalized = false) {
    const bufferView = append(
      componentType === 5126 ? Buffer.from(new Float32Array(values).buffer) : Buffer.from(values),
    )
    return accessors.push({ type, count, componentType, normalized, bufferView }) - 1
  }
  const attributes: Record<string, number> = {
    POSITION: add('VEC3', 8, [-1, 1, 0, 1, 1, 0, 1, -1, 0, -1, -1, 0, -1, 1, -2, 1, 1, -2, 1, -1, -2, -1, -1, -2]),
    NORMAL: add('VEC3', 8, Array.from({ length: 8 }, () => [0, 0, 1]).flat()),
    TEXCOORD_0: add('VEC2', 8, [0, 0, 255, 0, 255, 255, 0, 255, 0, 0, 255, 0, 255, 255, 0, 255], 5121, true),
  }
  const primitives = [
    [0, 2, 1, 0, 3, 2],
    [4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7],
  ].map((values, material) => ({ attributes, material, indices: add('SCALAR', values.length, values, 5121) }))
  const images = [{ mimeType: 'image/png', bufferView: append(image) }]
  if (skinned) {
    attributes.JOINTS_0 = add('VEC4', 8, Array(32).fill(0), 5121)
    attributes.WEIGHTS_0 = add('VEC4', 8, Array.from({ length: 8 }, () => [1, 0, 0, 0]).flat())
  }
  const animations = skinned
    ? [
        {
          name: 'rise',
          channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }],
          samplers: [{ input: add('SCALAR', 2, [0, 1]), output: add('VEC3', 2, [0, 0, 0, 0, 2, 0]) }],
        },
      ]
    : []
  const binary = Buffer.concat(pieces)
  const nodes: { mesh?: number; skin?: number; translation?: number[]; children?: number[]; scale?: number[] }[] =
    skinned ? [{ mesh: 0, skin: 0, translation: [10, 0, 0] }, {}] : [{ mesh: 0 }]
  const source = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: binary.length }],
    bufferViews,
    accessors,
    images,
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ wrapS: 33071, wrapT: 33071 }],
    materials: [
      { pbrMetallicRoughness: { baseColorTexture: { index: 0 } } },
      { pbrMetallicRoughness: { baseColorFactor: [0, 1, 0, 1] } },
    ],
    meshes: [{ primitives }],
    nodes,
    skins: skinned ? [{ joints: [1] }] : [],
    animations,
  }
  return { source, binary }
}
const words = (values: number[]) => Buffer.from(new Uint32Array(values).buffer)
export function glb({ source, binary }: { source: unknown; binary: Buffer } = crate()) {
  const json = Buffer.from(JSON.stringify(source))
  const padded = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])
  return Buffer.concat([
    words([0x46546c67, 2, 28 + padded.length + binary.length, padded.length, 0x4e4f534a]),
    padded,
    words([binary.length, 0x004e4942]),
    binary,
  ])
}

export function splatFile(centres = [1, 2, 3], normalized = false, mixed = false, skinned = false) {
  const { source, binary } = crate()
  const pieces = [binary]
  const count = centres.length / 3
  const attributes: Record<string, number> = {}
  function add(name: string, type: string, values: number[], componentType = 5126, unit = false) {
    const bytes = componentType === 5126 ? Buffer.from(new Float32Array(values).buffer) : Buffer.from(values)
    const bufferView =
      source.bufferViews.push({ buffer: 0, byteOffset: Buffer.concat(pieces).length, byteLength: bytes.length }) - 1
    pieces.push(bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4))
    attributes[name] = source.accessors.push({ bufferView, type, count, componentType, normalized: unit }) - 1
  }
  const repeat = (values: number[]) => Array.from({ length: count }, () => values).flat()
  const prefix = 'KHR_gaussian_splatting:'
  add('POSITION', 'VEC3', centres)
  add(
    prefix + 'ROTATION',
    'VEC4',
    repeat(normalized ? [0, 0, -128, 0] : [0, 0, 0, 1]),
    normalized ? 5120 : 5126,
    normalized,
  )
  add(
    prefix + 'SCALE',
    'VEC3',
    repeat(normalized ? [12, 15, 6] : [0.085, 0.1, 0.04]),
    normalized ? 5121 : 5126,
    normalized,
  )
  add(prefix + 'OPACITY', 'SCALAR', repeat([normalized ? 204 : 0.9]), normalized ? 5121 : 5126, normalized)
  add(prefix + 'SH_DEGREE_0_COEF_0', 'VEC3', repeat([-1, 1, 0.8]))
  if (skinned) {
    add('JOINTS_0', 'VEC4', repeat([0, 1, 2, 3]), 5121)
    add('WEIGHTS_0', 'VEC4', repeat([0, 0, 0, 1]))
  }
  const settings = { kernel: 'ellipse', colorSpace: 'srgb_rec709_display' }
  const primitive = { mode: 0, attributes, extensions: { KHR_gaussian_splatting: settings } }
  const triangles = source.meshes[0]!.primitives
  const data = Buffer.concat(pieces)
  source.buffers[0]!.byteLength = data.length
  return {
    binary: data,
    settings,
    attributes,
    source: {
      ...source,
      extensionsUsed: ['KHR_gaussian_splatting'],
      extensionsRequired: ['KHR_gaussian_splatting'],
      meshes: [{ primitives: [...(mixed ? triangles : []), primitive] }],
    },
  }
}
