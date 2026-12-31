import { readBuiltScene } from '@automataframework/3d/scene'
import { expect, test } from 'bun:test'
import { readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  buildEnvironment,
  checkSectors,
  compileSectors,
  packAnatomy,
  sampleMaterial,
  type SectorsPlan,
} from '../src/index.ts'
import { coarseBakeProfile } from '../src/environment/build.ts'
import { auditAnatomy } from '../src/anatomy/audit.ts'

const entry = { id: 'yard', kind: 'sectors3D', path: 'yard.json' }

test('unknown finishes identify the sector, surface, source line and stock choices', () => {
  const plan = structuredClone(example) as SectorsPlan
  const surfaces = plan.sectors[1]!.surfaces
  const typos = { walls: 'brik', floor: 'ston', ceiling: 'wod' }
  for (const side of ['walls', 'floor', 'ceiling'] as const) surfaces[side]!.material = typos[side]
  const text = JSON.stringify(plan, null, 2)
  const result = checkSectors(text, entry)
  if (result.ok) throw Error('Accepted unknown materials')
  expect(result.problems).toHaveLength(3)
  for (const [side, typo] of Object.entries(typos)) {
    const problem = result.problems.find(({ message }) => message.includes(typo))!
    expect(problem.message).toContain('hall')
    expect(problem.message).toContain(side)
    expect(problem.fix).toContain('brick')
    expect(problem.fix).toContain('stone')
    expect(text.split('\n')[problem.line - 1]).toContain(typo)
  }
})

test('sampling a misspelt material cannot return stone', () => {
  expect(() => sampleMaterial('brik', 'weathered', 0, 0)).toThrow(/brik.*brick/)
})

function vertices(values: number[]) {
  const points = new Set<string>()
  for (let i = 0; i < values.length; i += 3)
    points.add(
      values
        .slice(i, i + 3)
        .map(Math.fround)
        .join(','),
    )
  return points
}

function trimmedRoom() {
  const plan = structuredClone(example) as SectorsPlan
  plan.anatomy = ['cornice', 'skirting'].flatMap((kit) =>
    [0, 1, 2, 3].map((index) => ({
      id: kit + '-' + index,
      kit,
      on: index % 2 ? 'wall:hall-' + index : 'edge:hall/' + index,
    })),
  )
  return plan
}

test('a second cornice on the same wall still fails the overlap audit', () => {
  const plan = trimmedRoom()
  plan.anatomy!.push({ id: 'duplicate', kit: 'cornice', on: 'wall:hall-0' })
  const result = compileSectors(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const { entries, shell } = packAnatomy(result.value)
  expect(auditAnatomy(entries, shell).join(' ')).toMatch(/duplicate.*coplanar/)
})

test('cornices and skirting meet around all four walls and build without intersections', () => {
  const plan = trimmedRoom()
  const result = compileSectors(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const { entries, shell } = packAnatomy(result.value)
  expect(auditAnatomy(entries, shell)).toEqual([])
  expect(entries).toHaveLength(8)
  for (const [index, piece] of entries.entries()) {
    const points = piece.groups[0]!.positions
    const next = entries[index % 4 === 3 ? index - 3 : index + 1]!.groups[0]!.positions
    const adjacent = vertices(next)
    expect([...vertices(points)].filter((point) => adjacent.has(point)).length).toBeGreaterThanOrEqual(4)
  }
  const cwd = mkdtempSync(join(tmpdir(), 'trim-'))
  try {
    const root = join(cwd, 'public')
    mkdirSync(root)
    writeFileSync(join(root, 'automata.json'), JSON.stringify({ content: [entry] }))
    writeFileSync(join(root, entry.path), JSON.stringify(plan))
    expect(buildEnvironment(cwd, entry.id, coarseBakeProfile)).toEqual({ ok: true, value: [entry.id] })
    const built = (file: string) => readFileSync(join(root, 'built', entry.id, file))
    const scene = readBuiltScene(built('shell.glb'), { anatomy: built('anatomy.glb') })
    const trim = scene.meshes.filter((mesh) => mesh.probePivot3D)
    expect(trim).toHaveLength(8)
    for (const { positions } of trim) {
      const edges = new Map<string, number>()
      for (let i = 0; i < positions.length; i += 3) {
        const j = i % 9 === 6 ? i - 6 : i + 3
        const edge = [positions.slice(i, i + 3), positions.slice(j, j + 3)].toSorted().join('/')
        edges.set(edge, (edges.get(edge) ?? 0) + 1)
      }
      expect(new Set(edges.values())).toEqual(new Set([2]))
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 15000)
