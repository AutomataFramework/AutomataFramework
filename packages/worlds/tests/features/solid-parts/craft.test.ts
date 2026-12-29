import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { create } from '../../../../create-automata/src/index.ts'
import { resolve } from 'node:path'
import { readContent } from '@automataframework/core'
import { craftPiece, type CraftedPiece, environment, worldKinds } from '../../../src/index.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'

const bench = harbour.pieces.bench as CraftedPiece
function closed(piece: CraftedPiece) {
  const { model, shapes } = craftPiece(piece)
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
    const result = readContent(worldKinds.environment3D, { ...harbour, pieces: { bench: { parts } } })
    if (result.ok) throw Error('Accepted an invalid part')
    expect(result.problems[0]!.path.slice(0, 3)).toEqual(['pieces', 'bench', 'parts'])
    expect(result.problems[0]!.message).toContain(fix)
  }
})
const problems = (piece: unknown) => {
  const result = readContent(worldKinds.environment3D, { ...harbour, pieces: { ...harbour.pieces, bench: piece } })
  return result.ok ? [] : result.problems.map(({ path, message }) => [path.slice(2).join('.'), message])
}
test('a mistake in a model piece names each field, and a model is a mesh unless it says splat', () => {
  expect(problems({ model: 'Oak', extra: 1 })).toEqual([
    ['model', expect.stringContaining('is not right: Start with a lowercase letter')],
    ['', '"pieces.bench" is not right: Remove unknown field extra.'],
  ])
  expect(problems({ parts: [] })).toEqual([['parts', expect.stringContaining('Too small')]])
  expect(problems(5)).toEqual([['', expect.stringContaining('expected object')]])
  expect(environment({ ...harbour, pieces: { ...harbour.pieces, oak: { model: 'oak' } } }).pieces.oak).toEqual({
    model: 'oak',
    surface: 'mesh',
  })
})
test('PHY-71 both starter skill copies build the same solid bench', () => {
  const game = mkdtempSync(resolve(tmpdir(), 'solid-bench-'))
  try {
    create(game, resolve(import.meta.dir, '../../../../create-automata/template-3d'), '1.0.0')
    const [skill, copy] = ['.agents', '.claude'].map((folder) =>
      readFileSync(resolve(game, folder, 'skills/build-a-piece/SKILL.md'), 'utf8'),
    )
    expect(skill).toBe(copy)
    expect(closed(JSON.parse(skill!.split('```json')[1]!.split('```')[0]!))).toHaveLength(3)
  } finally {
    rmSync(game, { recursive: true, force: true })
  }
})
