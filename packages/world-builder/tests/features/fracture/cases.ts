import { deepStrictEqual } from 'node:assert'
import { createHash } from 'node:crypto'
import { fracture3D } from '../../../src/fracture/cells.ts'
import { decodeShards, encodeShards } from '../../../src/fracture/record.ts'

function prism(width: number, height: number, depth: number, triangular = false) {
  const base = [
    { x: 2, y: -1 },
    { x: 2 + width, y: -1 },
    { x: 2, y: height - 1 },
  ]
  if (!triangular) base.splice(2, 0, { x: 2 + width, y: height - 1 })
  const vertices = [3, 3 + depth].flatMap((z) => base.map((point) => ({ ...point, z })))
  const count = base.length
  const faces: Parameters<typeof fracture3D>[0]['faces'] = []
  for (let index = 0; index < count; index++) {
    const next = (index + 1) % count
    faces.push(
      { indices: [index, next, index + count], material: 'shell' },
      { indices: [next, next + count, index + count], material: 'shell' },
    )
    if (index >= 2)
      faces.push(
        { indices: [0, index, index - 1], material: 'end' },
        { indices: [count, index - 1 + count, index + count], material: 'end' },
      )
  }
  const divisor = triangular ? 3 : 2
  const centre = { x: 2 + width / divisor, y: -1 + height / divisor, z: 3 + depth / 2 }
  return { piece: { vertices, faces }, volume: (width * height * depth) / (triangular ? 2 : 1), centre }
}

const thin = prism(2, 1, 0.001)
for (const vertex of [...thin.piece.vertices, thin.centre]) vertex.z += vertex.x + vertex.y

export const pieces = [thin, prism(1, 1, 1), prism(8, 0.25, 3), prism(3, 2, 5, true)]
export const settings = [4, 8, 16, 32, 64].flatMap((cells) =>
  [0, 47, 2147483647].map((seed) => ({ cells, seed, inside: 'interior' })),
)

if (import.meta.main) {
  for (const { piece } of pieces) {
    for (const options of settings) {
      const shards = fracture3D(piece, options)
      const bytes = encodeShards(shards)
      deepStrictEqual(decodeShards(bytes), shards)
      console.log(createHash('sha256').update(bytes).digest('hex'))
    }
  }
}
