import { packGlb } from '@automataframework/3d/bake'

// Three quads share a joint. A displaced skin UV would sample solid cloth at the tear.
export function lining() {
  const pieces: Buffer[] = []
  let byteOffset = 0
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number }[] = []
  const accessors: { bufferView: number; type: string; componentType: number; count: number }[] = []
  function attribute(type: string, data: Float32Array | Uint8Array) {
    const bufferView = bufferViews.length
    bufferViews.push({ buffer: 0, byteOffset, byteLength: data.byteLength })
    const padding = (4 - (data.byteLength % 4)) % 4
    pieces.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength), Buffer.alloc(padding))
    byteOffset += data.byteLength + padding
    return accessors.push({ bufferView, type, componentType: data instanceof Float32Array ? 5126 : 5121, count: 6 }) - 1
  }
  const uv = [0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1]
  const shared = {
    JOINTS_0: attribute('VEC4', new Uint8Array(24)),
    WEIGHTS_0: attribute(
      'VEC4',
      Float32Array.from({ length: 24 }, (_, i) => Number(i % 4 === 0)),
    ),
    NORMAL: attribute(
      'VEC3',
      Float32Array.from({ length: 18 }, (_, i) => Number(i % 3 === 2)),
    ),
  }
  const primitives = [0, 30, 2].map((layer, index) => ({
    extras: { automataLayer: layer, automataSlot: layer === 30 ? 'covered' : layer === 2 ? 'coat' : 'body' },
    material: index,
    attributes: {
      ...shared,
      POSITION: attribute(
        'VEC3',
        Float32Array.from({ length: 18 }, (_, i) => {
          const start = Math.floor(i / 3) * 2
          return i % 3 === 0 ? 2 * uv[start]! - 1 : i % 3 === 1 ? 0.5 - uv[start + 1]! : index * 0.045
        }),
      ),
      TEXCOORD_0: attribute(
        'VEC2',
        Float32Array.from(uv, (value) => value / 4 + index / 3),
      ),
      _REGION: attribute('SCALAR', new Uint8Array(6).fill(16 + index)),
    },
  }))
  const binary = Buffer.concat(pieces)
  const source = {
    asset: { version: '2.0' },
    extras: { automataRegions: 1, automataLayerMask: 5 },
    buffers: [{ byteLength: binary.length }],
    bufferViews,
    accessors,
    materials: [
      [1, 0, 0, 1],
      [0, 1, 0, 1],
      [0, 0, 1, 1],
    ].map((baseColorFactor) => ({ pbrMetallicRoughness: { baseColorFactor } })),
    meshes: [{ primitives }],
    nodes: [{ mesh: 0, skin: 0 }, { name: 'root' }],
    skins: [{ joints: [1] }],
    scenes: [{ nodes: [0, 1] }],
    scene: 0,
  }
  return Buffer.from(packGlb(source, binary))
}
