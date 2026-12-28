import { test, expect } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { srgbToLinear } from '@automataframework/core'
import { levelBytes, line } from './level-fixture.ts'
import { prepareSplats, spacing, splatLevels } from '../../../src/figure-draw/splats/levels.ts'
import { splatIndices } from '../../../src/figure-draw/splats/rows.ts'
import { area } from '../../../src/figure-draw/splats/moments.ts'
import { translucent, splatTransition } from '../../../src/figure-draw/splats/split.ts'
import { splatLod3D } from '../../../src/figure-draw/render/shared.ts'
import { attributes3D } from '../../../src/surfaces/skin.ts'
import { splatView } from '../../../src/stage/frame/splats.ts'
import { compose } from '../../../src/geometry/matrix.ts'
import type { Geometry } from '../../../src/geometry/batches.ts'
import type { FrameView3D } from '../../../src/render-graph/types.ts'

test('Node and Bun produce identical vertex, joint and region bytes for both filtered levels', () => {
  const generated = levelBytes()
  const file = new URL('./level-fixture.ts', import.meta.url).href
  const script = "import { levelBytes } from '" + file + "'; process.stdout.write(Uint8Array.from(levelBytes()))"
  expect(generated.length).toBeGreaterThan(1000)
  expect([...execFileSync('node', ['--input-type=module', '-e', script])]).toEqual(generated)
  expect(levelBytes()).toEqual(generated)
})

test('the two largest axes give the area and the rest grid uses the median nearest distance', () => {
  const { vertices } = line(4)
  vertices.set([3, 0, 0, 0, 1, 0, 0, 0, 2], 3)
  expect(area(vertices, 0)).toBe(6 * Math.PI)
  vertices[32] = 5
  vertices[48] = 8
  expect(spacing(vertices, [0, 1, 2, 3])).toBe(2)
  expect(splatLevels({ vertices: new Float32Array() })).toEqual([])
  expect(splatLevels(line(1))[0]!.levels.map((part) => part.vertices.length)).toEqual([16, 16, 16])
  expect(splatLevels(line(4, 0))[0]!.levels.every((part) => part.vertices.every(Number.isFinite))).toBe(true)
})

test('nearest distances match an exhaustive search across split planes and coincident points', () => {
  const { vertices } = line(101)
  const indices = Array.from({ length: 51 }, (_, i) => 2 * i)
  for (const i of indices) vertices.set([(i * 23) % 17, i % 5, (i * i) % 13], i * 16)
  vertices.copyWithin(32, 0, 3)
  const nearest = indices
    .map((i) => {
      let best = Infinity
      for (const j of indices) {
        if (j === i) continue
        let squared = 0
        for (let axis = 0; axis < 3; axis++) squared += (vertices[i * 16 + axis]! - vertices[j * 16 + axis]!) ** 2
        best = Math.min(best, squared)
      }
      return Math.sqrt(best)
    })
    .toSorted((a, b) => a - b)
  expect(spacing(vertices, indices)).toBe(nearest[25]!)
  expect(spacing(vertices, indices.toReversed())).toBe(nearest[25]!)
})

test('distant cells keep first-seen order and equal masses keep the first representative', () => {
  const { vertices } = line(8)
  const positions = [2 ** 33, 0, -2, 2, 2 ** 33, 1, -1, 3]
  for (const [i, x] of positions.entries()) vertices[16 * i] = x
  vertices[15] = vertices[4 * 16 + 15] = 0
  const level = splatLevels({ vertices })[0]!.levels[1]!
  expect(level.vertices.filter((_, index) => index % 16 === 0)).toEqual(Float32Array.of(2 ** 33, 0.5, -1.5, 2.5))
  expect(splatIndices.get(level)).toEqual([0, 1, 2, 3])
  expect(level.vertices[15]).toBe(0)
})

test('each level merges original samples by region and preserves linear energy, spread and joint mass', () => {
  const { vertices } = line(8, 0.2)
  const regions = Uint8Array.of(4, 4, 4, 4, 7, 7, 7, 7)
  const skin = attributes3D({
    joints: Array.from({ length: 8 }, (_, i) => [i, 8, 9, 10]).flat(),
    weights: Array.from({ length: 8 }, () => [0.4, 0.3, 0.2, 0.1]).flat(),
  })
  const source = vertices.slice()
  const result = splatLevels({ vertices, skin, regions })
  expect(result).toHaveLength(2)
  for (const [index, { levels }] of result.entries()) {
    expect(levels.map((level) => level.vertices.length / 16)).toEqual([4, 2, 1])
    const pair = levels[1]!.vertices
    expect(pair[0]).toBe(4 * index + 0.5)
    expect(area(pair, 0)).toBeCloseTo(Math.PI * Math.sqrt(1.25), 6)
    expect(srgbToLinear(pair[12]!)).toBeCloseTo(0.5, 6)
    expect(srgbToLinear(pair[14]!)).toBeCloseTo(0.5, 6)
    const last = levels[2]!
    expect(last.vertices[0]).toBe(4 * index + 1.5)
    expect(last.regions).toEqual(Uint8Array.of(index ? 7 : 4))
    expect(area(last.vertices, 0) * last.vertices[15]!).toBeCloseTo(0.8 * Math.PI, 6)
    expect([...new Uint32Array(last.skin!.buffer, 0, 4)]).toEqual([8, 9, index * 4, index * 4 + 1])
    expect(last.skin!.slice(4).reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 6)
  }
  expect(vertices).toEqual(source)
})

test('tilted pairs preserve off-diagonal covariance and clamp opacity at one', () => {
  const cloud = line(2)
  cloud.vertices[17] = 1
  const { vertices } = splatLevels(cloud)[0]!.levels[1]!
  expect(vertices[15]).toBe(1)
  const xy = [3, 6, 9].reduce((sum, i) => sum + vertices[i]! * vertices[i + 1]!, 0)
  expect(xy).toBeCloseTo(0.25, 6)
  expect(area(vertices, 0)).toBeCloseTo(Math.PI * Math.sqrt(1.5), 6)
})

const level = (current: number, ...sizes: number[]) => sizes.map((size) => splatLod3D(size, undefined, current))

test('both borders require ten percent of travel, including jumps across two levels', () => {
  expect(level(0, 108, 107, 25)).toEqual([0, 1, 2])
  expect(level(1, 133, 132, 25.2, 25)).toEqual([0, 1, 1, 2])
  expect(level(2, 30.8, 31, 133)).toEqual([2, 1, 0])
  expect(splatLod3D(71, { nearPixels: 70, farPixels: 12 })).toBe(0)
})

function camera(source: Geometry) {
  const geometry = prepareSplats(source)
  const view = splatView()
  const projection = compose({ x: 0, y: 0, z: 0 })
  return (size: number, cap = 100, lessMotion = false) => {
    const frame = {
      quality: 'medium',
      width: size,
      height: size,
      camera: { position3D: { x: 0, y: 0, z: 4 }, target3D: { x: 0, y: 0, z: 0 } },
      draws: { projection, solid: { draws: [{ geometry, uniforms: projection }] } },
    } as FrameView3D
    const trace = view(frame, cap, undefined, lessMotion)
    return { ...trace, draws: frame.draws.solid.draws }
  }
}

test('eight frames give complementary solid masks, and reduced motion cuts in one frame', () => {
  const show = camera(line(4))
  expect(show(60).draws[0]!.geometry.vertices.length).toBe(64)
  for (let i = 0; i < 8; i++) {
    const { draws } = show(40)
    expect(draws.map((draw) => draw.geometry.vertices.length)).toEqual([64, 32])
    expect(draws.map(splatTransition)).toEqual([
      [i / 7, 0, 0, 0],
      [i / 7, 0, 1, 0],
    ])
    for (let cell = 0; cell < 16; cell++) {
      const threshold = (cell + 0.5) / 16
      expect(
        draws.filter((draw) => {
          const [share, , incoming] = splatTransition(draw)
          return incoming ? threshold < share! : threshold >= share!
        }),
      ).toHaveLength(1)
    }
  }
  expect(show(40).draws).toHaveLength(1)
  const far = show(8, 100, true)
  expect(far.draws).toHaveLength(1)
  expect(far.draws[0]!.geometry.vertices.length).toBe(16)
})

test('both transparent levels share a depth order and count together against the cap', () => {
  const source = line(4, 0.1)
  for (let i = 0; i < 4; i++) source.vertices[16 * i + 2] = i / 8
  const show = camera(source)
  expect(show(60).splatOrderBytes).toBe(16)
  for (let i = 0; i < 8; i++) {
    const { draws, splatSorts, splatOrderBytes } = show(40, 6)
    expect(draws).toHaveLength(1)
    const draw = draws[0]!
    expect(splatSorts).toBe(Number(i === 0))
    expect(splatOrderBytes).toBe(i === 0 ? 24 : 0)
    const order = translucent.get(draw)!.order!.array
    expect(Array.from(order.subarray(0, 6))).toEqual([0, 4, 1, 2, 5, 3])
    const [share, start, end] = splatTransition(draw)
    expect([share, start, end]).toEqual([i / 7, 4, 6])
  }
  const after = translucent.get(show(40).draws[0]!)!
  expect(after.count).toBe(2)
  expect(Array.from(after.order!.array.subarray(0, 2))).toEqual([4, 5])
  const over = show(60, 5)
  expect(over.lowered[0]).toMatchObject({ from: 6, to: 0 })
  expect(over.draws.map((draw) => translucent.get(draw)?.count)).toEqual([2, 4])
  expect(over.draws.map((draw) => splatTransition(draw)[3])).toEqual([4, 0])
})

test('one figure can show full and distant regions at once, and a second view starts independently', () => {
  const source = line(8)
  for (let point = 4; point < 8; point++) {
    const start = point * 16
    for (let i = start; i < start + 12; i++) source.vertices[i]! *= 0.125
  }
  const show = camera({ ...source, regions: Uint8Array.of(1, 1, 1, 1, 2, 2, 2, 2) })
  const parts = show(60).draws.map(({ geometry }) => [geometry.regions![0], geometry.vertices.length / 16])
  expect(parts).toEqual([
    [1, 4],
    [2, 1],
  ])
  expect(show(40).draws).toHaveLength(3)
  const other = camera({ ...source, regions: Uint8Array.of(1, 1, 1, 1, 2, 2, 2, 2) })
  expect(other(40).draws).toHaveLength(2)
})

test('a merged opacity can move a clear pair into the solid pass', () => {
  const show = camera(line(2, 0.6))
  const close = show(100)
  expect(translucent.get(close.draws[0]!)?.count).toBe(2)
  const distant = show(40, 100, true)
  expect(distant.draws).toHaveLength(1)
  expect(translucent.get(distant.draws[0]!)).toBeUndefined()
  expect(distant.draws[0]!.geometry.vertices[15]).toBe(1)
})
