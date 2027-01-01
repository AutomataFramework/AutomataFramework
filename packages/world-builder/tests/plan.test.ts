import { buildColliders } from '../src/surfaces/build.ts'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  sectors,
  checkSectors,
  compileSectors,
  triangulate2D,
  signedArea2D,
  contains2D,
  overlaps2D,
  type Point2D,
  type SectorsPlan,
} from '../src/index.ts'

const plan = () => structuredClone(example) as SectorsPlan
const entry = { kind: 'sectors3D', id: 'yard', path: 'yard.json' }
const square = (x: number, z: number): Point2D[] => [
  [x, z],
  [x + 1, z],
  [x + 1, z + 1],
  [x, z + 1],
]
test('RST-15 the complete design example parses before checking links', () => {
  const spec = readFileSync(
    new URL(
      '../../../docs/superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md',
      import.meta.url,
    ),
    'utf8',
  )
  const data = JSON.parse(spec.split('### The environment builder')[1]!.split('```json')[1]!.split('```')[0]!)
  expect(sectors(data)).toEqual(data)
})
function problem(data: unknown, pattern: RegExp) {
  const text = JSON.stringify(data, null, 2)
  const result = checkSectors(text, entry)
  if (result.ok) throw Error('Expected a plan problem')
  const first = result.problems[0]!
  expect(first.file).toBe('yard.json')
  expect(first.line).toBeGreaterThan(1)
  expect(first.message).toMatch(pattern)
  expect(first.fix).toMatch(/\.$/)
  return text.split('\n')[first.line - 1]!.trim()
}
test('RST-15 bad fields, loops and holes point at the source with a fix', () => {
  const data = plan()
  expect(problem({ ...data, extra: true }, /extra/)).toContain('extra')
  expect(problem({ ...data, format: 2 }, /format/)).toContain('format')
  const yard = data.sectors[0]!
  yard.holes2D = [square(1, 1)]
  expect(problem(data, /wrong way/)).toBe('[')
  yard.holes2D = [square(9, 1).toReversed()]
  problem(data, /hole leaves/)
  delete yard.holes2D
  yard.loop2D = yard.loop2D.toReversed()
  expect(problem(data, /wrong way/)).toContain('loop2D')
  yard.loop2D.length = 2
  expect(problem(data, /at least 3/)).toContain('loop2D')
})
test('RST-16 rejects invalid shells, links and routes', () => {
  const data = plan()
  const yard = data.sectors[0]!,
    door = data.openings[0]!
  problem({ ...data, start: 'missing' }, /start/)
  problem({ ...data, reach: ['missing'] }, /destination/)
  problem({ ...data, openings: [] }, /walking route/)
  problem({ ...data, openings: [data.openings[1]] }, /walking route/)
  for (const change of [{ to: 'missing' }, { from: 'missing' }])
    problem({ ...data, openings: [{ ...door, ...change }] }, /missing sector/)
  for (const change of [{ a2D: [0, 0] }, { b2D: [9, 6] }])
    problem({ ...data, openings: [{ ...door, ...change }] }, /shared wall/)
  expect(problem({ ...data, openings: [{ ...door, height: 5 }] }, /above the ceiling/)).toContain('height')
  yard.walkable = false
  problem(data, /start/)
  yard.walkable = true
  yard.floorSlope2D = [0, -0.1]
  yard.ceilingSlope2D = [-0.3, 0]
  problem({ ...data, reach: [], openings: [] }, /too low/)
  yard.loop2D = [
    [0, 0],
    [4, 4],
    [0, 4],
    [4, 0],
  ]
  problem(data, /crosses itself/)
})
test('RST-16 compares sloped volumes only where the sectors meet', () => {
  const data = plan()
  data.openings = []
  data.reach = []
  const hall = data.sectors[1]!
  hall.loop2D = square(2, 2)
  hall.floor = 4
  hall.ceiling = 6
  expect(compileSectors(data).ok).toBe(true)
  hall.floorSlope2D = [-0.2, 0]
  problem(data, /overlap/)
})
test('RST-17 shared walls cut both openings and preserve the sill and lintels', () => {
  const data = plan()
  const first = compileSectors(data)
  if (!first.ok) throw Error(JSON.stringify(first.problems))
  const shell = first.value
  expect(shell.revision).toMatch(/^[a-f0-9]{64}$/)
  expect(compileSectors(data)).toEqual(first)
  expect(compileSectors({ ...data, seed: 8 })).not.toEqual(first)
  expect(shell.routes.hall).toEqual(['yard', 'hall'])
  expect(shell.regions[0]!.dependencies).toEqual(['north'])
  for (const id of ['yard-2', 'hall-0']) {
    const wall = shell.walls.find((w) => w.id === id)!
    expect(wall.sharedWith).toHaveLength(1)
    expect(
      wall.spans.map((s) => [Math.min(s.a2D[0], s.b2D[0]), Math.max(s.a2D[0], s.b2D[0]), s.bottomA, s.topA]).toSorted(),
    ).toEqual([
      [0, 1, 0, 4],
      [1, 3, 2, 4],
      [3, 4, 0, 4],
      [4, 6, 0, 1],
      [4, 6, 3, 4],
      [6, 8, 0, 4],
    ])
  }
})
test('RST-17 concave floors exclude holes and sample both slopes at every vertex', () => {
  const data = plan()
  const yard = data.sectors[0]!
  yard.loop2D = [
    [0, 0],
    [8, 0],
    [8, 6],
    [4, 6],
    [4, 5],
    [0, 5],
  ]
  yard.holes2D = [square(1, 1).toReversed(), square(5, 1).toReversed()]
  yard.floorSlope2D = [0.1, 0.2]
  yard.ceilingSlope2D = [0, 0.1]
  expect(contains2D(yard, [1.5, 1.5])).toBe(false)
  expect(overlaps2D(yard, { loop2D: square(1, 1) })).toBe(false)
  const area = triangulate2D(yard).reduce((total, t) => total + signedArea2D(t), 0)
  expect(Math.abs(area - 42)).toBeLessThan(1 / 65536)
  const result = compileSectors({ ...data, reach: [], openings: [] })
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  for (const {
    point2D: [x, z],
    floor,
    ceiling,
  } of result.value.sectors[0]!.triangles.flat()) {
    expect(floor).toBeCloseTo(x * 0.1 + z * 0.2, 10)
    expect(ceiling).toBeCloseTo(4 + z * 0.1, 10)
  }
})

test('decorative plants leave collision bodies unchanged', () => {
  const data = plan()
  function bodies() {
    const result = compileSectors(data)
    if (!result.ok) throw Error(JSON.stringify(result.problems))
    return buildColliders(result.value).bodies
  }
  const original = bodies()
  data.sectors[0]!.components = { foliage3D: { model: 'grass', density: 32, seed: 1, sway: 1 } }
  expect(bodies()).toEqual(original)
})
