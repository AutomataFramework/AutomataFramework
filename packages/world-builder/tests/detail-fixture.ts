import { packGlb } from '@automataframework/3d/bake'

export function hillside() {
  const positions: number[] = []
  const indices: number[] = []
  const side = 25
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      positions.push(x / 12 - 1, y / 12 - 1, ((x - 12) ** 2 + (y - 12) ** 2) / 1024)
      const slot = y * side + x
      if (x && y) indices.push(slot - side - 1, slot - side, slot, slot, slot - 1, slot - side - 1)
    }
  const points = Buffer.from(new Float32Array(positions).buffer)
  const faces = Buffer.from(new Uint32Array(indices).buffer)
  const bytes = Buffer.concat([points, faces])
  return packGlb(
    {
      asset: { version: '2.0' },
      buffers: [{ byteLength: bytes.length }],
      bufferViews: [
        { buffer: 0, byteLength: points.length },
        { buffer: 0, byteOffset: points.length, byteLength: faces.length },
      ],
      accessors: [
        { bufferView: 0, count: positions.length / 3, type: 'VEC3', componentType: 5126 },
        { bufferView: 1, count: indices.length, type: 'SCALAR', componentType: 5125 },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    },
    bytes,
  )
}
