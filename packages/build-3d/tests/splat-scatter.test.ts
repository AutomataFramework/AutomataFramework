import { expect, test } from 'bun:test'
import { readSplats3D } from '@automataframework/3d/scene'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import { checkSectors3D, compileSectors3D, sectorsSchema3D, type SectorsPlan3D } from '../src/index.ts'

import grove from '../../../docs/examples/splat-scatter.json' with { type: 'json' }
import { scatterSplats3D } from '../src/features/splat-scatter/scatter.ts'

const tree = { id: 'elm', asset: 'elm-model', class: 'tree', sector: 'yard', position2D: [0.1, 5.9] } as const
const canopy = { id: 'leaves', kind: 'canopy', on: 'asset:elm', radius: 1, count: 512 } as const

test('RST-29 only foliage and soft placements may choose a surface', () => {
  const anatomy = { id: 'step', kit: 'curb', on: 'edge:yard/0' }
  for (const surface of ['mesh', 'splat']) {
    for (const [key, item] of [
      ['sectors', example.sectors[0]],
      ['openings', example.openings[0]],
      ['anatomy', anatomy],
    ] as const) {
      expect(sectorsSchema3D.safeParse({ ...example, [key]: [item] }).success).toBe(true)
      expect(sectorsSchema3D.safeParse({ ...example, [key]: [{ ...item, surface }] }).success).toBe(false)
    }
    for (const kind of [undefined, 'tree', 'prop-small', 'prop', 'prop-large', 'structure', 'foliage', 'soft']) {
      const asset = { ...tree, class: kind }
      expect(sectorsSchema3D.safeParse({ ...example, assets: [asset] }).success).toBe(true)
      expect(sectorsSchema3D.safeParse({ ...example, assets: [{ ...asset, surface }] }).success).toBe(
        kind === 'foliage' || kind === 'soft',
      )
    }
  }
})

test('RST-29 a hard splat kind is refused at its source line', () => {
  for (const kind of ['wall', 'floor', 'prop', 'building', 'grass']) {
    const text = JSON.stringify({ ...example, splats: [{ ...canopy, kind }] }, null, 2)
    const result = checkSectors3D(text, { kind: 'sectors3D', id: 'yard', path: 'yard.json' })
    if (result.ok) throw Error('Accepted ' + kind)
    expect(result.problems).toHaveLength(1)
    const problem = result.problems[0]!
    expect(text.split('\n')[problem.line - 1]).toContain(kind)
    expect(problem.message).toMatch(/^.*canopy.*vista.*\.$/)
  }
})

function scatter(source: SectorsPlan3D) {
  const result = compileSectors3D(source)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return scatterSplats3D(result.value, source)
}
function points(bytes: Uint8Array) {
  const result = readSplats3D('growth.splat.glb', bytes)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const data = Buffer.from(bytes)
  const json = data.toString('utf8', 20, 20 + data.readUInt32LE(12))
  expect(JSON.parse(json).asset).toEqual({ version: '2.0', extras: { automataBake: { format: 1 } } })
  expect(json.match(/"extras"/g)).toHaveLength(1)
  expect(json).not.toContain('generator')
  const { positions, count } = result.value.splats[0]!
  return Array.from(
    { length: count },
    (_, index) => positions.slice(index * 3, index * 3 + 3) as [number, number, number],
  )
}

test('RST-33 stored centres clear sloped floors, walls and holes for every kind', () => {
  const plan = sectorsSchema3D.parse(grove)
  const generate = scatter(plan)
  for (const entry of plan.splats!) {
    const bytes = generate(entry)
    expect(bytes).toEqual(generate(entry))
    const cloud = points(bytes)
    expect(cloud.length).toBe(entry.count)
    for (const [a, b, c] of cloud) {
      const [x, y, z] = entry.kind === 'canopy' ? ([a + 1, b + 1.125, c + 1] as const) : ([a, b, c] as const)
      if (entry.kind === 'vista') {
        expect(x).toBeGreaterThan(8.02)
        expect(y).toBeGreaterThan(1)
        continue
      }
      expect(x > 0 && x < 8 && z > 0 && z < 6).toBe(true)
      expect(x >= 2 && x <= 4 && z >= 2 && z <= 4).toBe(false)
      const height = y - (1 + x / 8)
      expect(height).toBeGreaterThan(0)
      if (y <= 6) {
        expect(Math.min(x, 8 - x, z, 6 - z)).toBeGreaterThan(0.02)
        if (x >= 2 && x <= 4) expect(z < 1.98 || z > 4.02).toBe(true)
        if (z >= 2 && z <= 4) expect(x < 1.98 || x > 4.02).toBe(true)
      }
      if (entry.kind === 'canopy') expect(Math.hypot(x - 1, y - 3, z - 1)).toBeLessThanOrEqual(entry.radius)
      if (entry.kind === 'cloud') expect(y).toBeGreaterThanOrEqual(6)
      if (entry.kind === 'mist') expect(height).toBeLessThanOrEqual(entry.radius)
      if (entry.kind === 'ivy') expect(z).toBeLessThan(0.05)
      if (entry.kind === 'moss' || entry.kind === 'bush') expect(height).toBeLessThan(entry.radius + 0.03)
    }
  }
})

test('RST-33 the stream follows the plan seed and entry id, and a blocked target fails', () => {
  const plan = sectorsSchema3D.parse({ ...example, assets: [tree] })
  const generate = scatter(plan)
  const bytes = generate(canopy)
  expect(bytes).not.toEqual(generate({ ...canopy, id: 'other' }))
  expect(bytes).not.toEqual(scatter({ ...plan, seed: plan.seed + 1 })(canopy))
  for (const [dx, y, dz] of points(bytes)) {
    const x = dx + 0.1,
      z = dz + 5.9
    expect(Math.hypot(x - 0.1, y - 1, z - 5.9)).toBeLessThanOrEqual(1)
    expect(z < 5.98 || (z < 6 && x > 1 && x < 3 && y < 2)).toBe(true)
  }
  expect(() => generate({ ...canopy, target3D: [1, -2, 1], count: 1 })).toThrow(/floors/)
  expect(() => generate({ ...canopy, on: 'floor:yard' })).toThrow(/tree/)
  expect(() => generate({ ...canopy, on: 'asset:missing' })).toThrow(/tree/)
  expect(() => scatter(sectorsSchema3D.parse({ ...example, assets: [{ ...tree, class: 'prop' }] }))(canopy)).toThrow(
    /tree/,
  )
})

test('canopy spheres are opaque with varied outward normals and deterministic radii', () => {
  const generate = scatter(sectorsSchema3D.parse({ ...example, assets: [tree] }))
  const bytes = generate(canopy)
  expect(bytes).toEqual(generate(canopy))
  const result = readSplats3D('leaves.splat.glb', bytes)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const { rotations, scales, opacity, positions } = result.value.splats[0]!
  const widths = scales.filter((_, index) => index % 3 === 0)
  expect(opacity.every((value) => value === 1)).toBe(true)
  expect(scales.every((value, i) => value === widths[Math.floor(i / 3)])).toBe(true)
  expect(Math.max(...widths)).toBeLessThanOrEqual(0.16)
  for (let i = 0; i < widths.length; i++) {
    const y = rotations[i * 4 + 1]!,
      z = rotations[i * 4 + 2]!,
      w = rotations[i * 4 + 3]!
    const nx = 1 - 2 * (y * y + z * z),
      ny = 2 * w * z,
      nz = -2 * w * y
    const dot = nx * positions[i * 3]! + ny * (positions[i * 3 + 1]! - 1) + nz * positions[i * 3 + 2]!
    expect(dot).toBeGreaterThan(0)
  }
  for (const values of [
    widths,
    rotations.filter((_, index) => index % 4 === 2),
    rotations.filter((_, index) => index % 4 === 1),
  ])
    expect(new Set(values).size).toBeGreaterThan(8)
})

test('RST-33 ivy follows solid wall area and leaves the door and window clear', () => {
  const generate = scatter(sectorsSchema3D.parse(example))
  const ivy = { ...canopy, kind: 'ivy' as const, on: 'wall:yard-2', count: 4096 }
  const growth = points(generate(ivy))
  for (const [x, y, z] of growth) {
    expect(z).toBeLessThan(5.98)
    expect(z).toBeGreaterThan(5.9)
    if (x > 1 && x < 3) expect(y).toBeGreaterThanOrEqual(2)
    if (x > 4 && x < 6) expect(y <= 1 || y >= 3).toBe(true)
  }
  // The uncut right strip covers 8 of the wall's 24 square metres.
  expect(Math.abs(growth.filter(([x]) => x > 6).length / growth.length - 1 / 3)).toBeLessThan(0.03)
  expect(points(generate({ ...ivy, on: 'wall:yard-2-0' })).every(([x]) => x >= 6)).toBe(true)
})
