import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { craftPiece3D, type CraftedPiece3D, environmentSchema3D } from '../../../src/index.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'

const bench = harbour.pieces.bench as CraftedPiece3D
function closed(piece: CraftedPiece3D) {
  const { model, shapes } = craftPiece3D(piece)
  expect(model.meshes).toHaveLength(1)
  expect(shapes).toHaveLength(piece.parts.filter((part) => part.solid !== false).length)
  const { positions, normals, indices, material, colours } = model.meshes[0]!
  expect(material.texture).toBeUndefined()
  expect(colours.length).toBe(positions.length)
  const edges = new Map<string, number>()
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = indices.slice(i, i + 3).map((index) => index * 3)
    const normal = triangle.map((offset) => normals.slice(offset, offset + 3))
    expect(normal[0]).toEqual(normal[1])
    expect(normal[1]).toEqual(normal[2])
    expect(normal[0]!.reduce((sum, value) => sum + value * value, 0)).toBeCloseTo(1, 6)
    const points = triangle.map((offset) => positions.slice(offset, offset + 3).join(','))
    for (let j = 0; j < 3; j++) {
      const edge = [points[j], points[(j + 1) % 3]].toSorted().join('/')
      edges.set(edge, (edges.get(edge) ?? 0) + 1)
    }
  }
  expect(new Set(edges.values())).toEqual(new Set([2]))
  return shapes
}
test('PHY-63 solid faces, hulls and decorative parts', () => {
  expect(closed(bench).map((shape) => shape.shape)).toEqual(['box', 'cylinder'])
  const wedge = {
    shape: 'wedge',
    size3D: { x: 2, y: 1, z: 1 },
    color: '#abcdef',
    position3D: { x: 0, y: 0, z: 0 },
    rotation3D: { x: 0, y: 1, z: 0, w: 0 },
  } as const
  expect(closed({ parts: [wedge, { ...bench.parts[0]!, solid: false }] })).toMatchObject([
    { shape: 'hull', rotation3D: wedge.rotation3D },
  ])
})
test('PHY-64 invalid parts name the piece and fix', () => {
  const first = bench.parts[0]!
  for (const [parts, fix] of [
    [Array(257).fill(first), '256'],
    [[{ ...first, size3D: { x: 1, y: 0, z: 1 } }], 'greater than zero'],
    [[{ ...first, shape: 'disc' }], 'box'],
    [[{ ...first, extra: true }], 'Remove unknown'],
  ] as const) {
    const result = environmentSchema3D.safeParse({ ...harbour, pieces: { ...harbour.pieces, bench: { parts } } })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('bench')
      expect(result.error.message).toContain(fix)
    }
  }
})
test('PHY-71 both starter skill copies build the same solid bench', () => {
  const [skill, copy] = ['.agents', '.claude'].map((folder) =>
    readFileSync(
      resolve(import.meta.dir, '../../../../create-automata/template-3d', folder, 'skills/build-a-piece/SKILL.md'),
      'utf8',
    ),
  )
  expect(skill).toBe(copy)
  expect(closed(JSON.parse(skill!.split('```json')[1]!.split('```')[0]!))).toHaveLength(3)
})
