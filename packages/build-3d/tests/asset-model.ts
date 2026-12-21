import { packGlb3D } from '@automataframework/3d/bake'
import { greyScan } from './fixture.ts'

export function intakeModel(side = 32) {
  const source = greyScan(side, side, new Uint8Array((((side * side) / 64) * 6) / 8))
  const comment = Buffer.from('discard-this-comment')
  const jpeg = Buffer.concat([
    source.subarray(0, 2),
    Buffer.from([255, 254, 0, comment.length + 2]),
    comment,
    source.subarray(2),
  ])
  const positions = [10, 20, 30, 110, 20, 30, 10, 220, 30, 10, 20, 330]
  const coords = [0, 0, 1, 0, 0, 1, 1, 1]
  const chunks = [
    Buffer.from(new Float32Array(positions).buffer),
    Buffer.from(new Float32Array(coords).buffer),
    Buffer.from([0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2]),
    jpeg,
    comment,
  ]
  const bufferViews = chunks.map((part, i) => ({
    buffer: 0,
    byteOffset: chunks.slice(0, i).reduce((sum, b) => sum + b.length, 0),
    byteLength: part.length,
  }))
  const binary = Buffer.concat(chunks)
  const asset = { version: '2.0', generator: 'discard', copyright: 'discard', extras: { secret: 'discard' } }
  return packGlb3D(
    {
      asset,
      buffers: [{ byteLength: binary.length }],
      bufferViews,
      accessors: [
        { bufferView: 0, type: 'VEC3', count: 4, componentType: 5126 },
        { bufferView: 1, type: 'VEC2', count: 4, componentType: 5126 },
        { bufferView: 2, type: 'SCALAR', count: 12, componentType: 5121 },
      ],
      images: [
        { bufferView: 3, mimeType: 'image/jpeg' },
        { bufferView: 4, mimeType: 'image/jpeg' },
      ],
      textures: [{ source: 0 }],
      materials: [{ name: 'discard', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
      nodes: [{ mesh: 0, extras: asset }, { camera: 0 }],
      cameras: [{}],
      scenes: [{ nodes: [0, 1] }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
    },
    Buffer.concat([binary, Buffer.alloc((4 - (binary.length % 4)) % 4)]),
  )
}
