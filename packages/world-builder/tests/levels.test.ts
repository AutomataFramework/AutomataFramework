import { directions, wrappedTexel } from '../src/asset-shape/render.ts'
import { azimuth, elevation } from '../../examples-3d/props/src/orbit.ts'
import { expect, test } from 'bun:test'
import { readGlb } from '@automataframework/3d/scene'
import { bounds } from '@automataframework/3d/bake'
import { quayCrate } from '../../../scripts/quay-crate.ts'
import { simplify } from '../src/asset-shape/levels.ts'
import { limits, measure, totals, triangles } from '../src/asset-shape/budget.ts'
import { selectDetail, cardVertices3D } from '../../3d/src/built-scene/card.ts'
function crate() {
  const model = readGlb('crate', quayCrate())
  if (!model.ok) throw Error()
  return model.value
}
test('RST-32 collapsed levels keep bounding extrema and both sides of UV seams', () => {
  const source = crate().meshes
  const seams = (mesh: (typeof source)[number]) => {
    const map = new Map<string, Set<string>>()
    for (const i of mesh.indices) {
      const p = mesh.positions.slice(i * 3, i * 3 + 3).join(',')
      const uv = map.get(p) ?? new Set<string>()
      uv.add(mesh.coordinates.slice(i * 2, i * 2 + 2).join(','))
      map.set(p, uv)
    }
    return new Map([...map].filter(([, uv]) => uv.size > 1))
  }
  const original = seams(source[0]!)
  expect(original.size).toBeGreaterThan(0)
  let meshes = source
  for (const target of [1000, 400]) {
    meshes = simplify(meshes, target)
    expect(triangles(meshes)).toBeLessThanOrEqual(target)
    expect(bounds(new Float32Array(meshes[0]!.positions))).toEqual(bounds(new Float32Array(source[0]!.positions)))
    expect(seams(meshes[0]!)).toEqual(original)
  }
})
test('RST-32 class and sector refusals give both numbers and instances share texture memory', () => {
  const model = crate()
  expect(() => measure('prop-small', model, model.meshes, model.meshes)).toThrow('1152 but the limit is 400')
  const budget = { lod0: 4000, lod1: 1000, textureBytes: 3000000, limits: limits('prop') }
  const read = () => budget
  const rows = totals('yard', ['crate', 'crate'], read)
  expect(rows.map((row) => row.triangles)).toEqual([2000, 8000, 8000, 8000])
  expect(rows.every((row) => row.textureBytes === 3000000)).toBe(true)
  expect(() => totals('yard', Array(151).fill('crate'), read)).toThrow('151000 but the limit is 150000')
  expect(() =>
    totals(
      'yard',
      Array.from({ length: 34 }, (_, i) => String(i)),
      read,
    ),
  ).toThrow('102000000 but the limit is 100663296')
})
test('RST-94 distance keeps real geometry and explicit cards retain atlas coordinates', () => {
  const base = { x: 0, y: 0, z: 0 }
  const impostor = {
    span: 2,
    side: 64,
    directions: [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
    ],
  }
  const model = { id: 'box', size: [1, 2, 1], impostor, budget: { limits: { far: 10 } } }
  const select = (x: number, z: number) => selectDetail(model, { x, y: 1, z }, base).asset
  expect([select(0, 2), select(0, 10), select(0, 11), select(11, 0)]).toEqual([
    'box-lod0',
    'box-lod1',
    'box-lod1',
    'box-lod1',
  ])
  const vertices = cardVertices3D(impostor, 1)
  expect(vertices.length).toBe(66)
  expect(vertices[6]).toBe(0.25)
  expect(vertices[28]).toBe(0.375)
})

test('RST-94 the quay crate stays on meshes out to 100 metres', () => {
  const { far } = limits('prop')
  const model = {
    id: 'quay',
    size: [1.2, 1, 1.05],
    budget: { limits: { far } },
    impostor: { directions, span: 2, side: 128 },
  }
  const x = Math.sin(azimuth) * Math.cos(elevation),
    y = Math.sin(elevation),
    z = Math.cos(azimuth) * Math.cos(elevation)
  const select = (r: number) => selectDetail(model, { x: x * r, y: 0.5 + y * r, z: z * r }, { x: 0, y: 0, z: 0 })
  expect([select(2.95).level, select(8.5).level, select(far - 0.001).level, select(15).level]).toEqual([
    'lod0',
    'lod1',
    'lod1',
    'lod1',
  ])
  for (let distance = 1; distance <= 100; distance++) {
    expect(select(distance).asset).toBe(distance <= far / 2 ? 'quay-lod0' : 'quay-lod1')
  }
})
test('RST-94 wrapping a negative UV cannot sample past the last texel', () => {
  expect([-1e-17, -0.25, 0, 1, 1.25].map((value) => wrappedTexel(value, 128))).toEqual([127, 96, 0, 0, 32])
})

test('mesh levels retain the original joint and weight indices on bound primitives', () => {
  const part = crate().meshes[0]!
  const bound = { ...part, attributes: { ...part.attributes, JOINTS_0: 3, WEIGHTS_0: 4 } }
  expect(simplify([bound], 400)[0]).toBe(bound)
})
