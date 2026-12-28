import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { lightQualityPresets2D } from '../src/light/index.ts'
import { polygon, blockers } from '../src/light/geometry/polygon.ts'
import { choose } from '../src/light/quality.ts'
import { rank, select, type Source } from '../src/light/rank.ts'
import { clip, texel } from '../src/light/model/projection.ts'
import { radialMap } from '../src/light/reference.ts'

const at = { x: 0, y: 0, rotation: 0, scale: 1, plane: 0 }
const square = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
  { x: 0, y: 4 },
]
const view = { left: -10, right: 10, top: -10, bottom: 10 }
const torch = { type: 'point', x: 0, y: 0, plane: 0, id: 'torch', radius: 32, colour: '#ff0000' } as const
const wall = (id: string, x: number, block = 0) => polygon(id, { polygon: square }, { ...at, x, y: -2 }, block)

test('a turned, doubled polygon closes between the named world corners', () => {
  const shape = polygon('box', { polygon: square }, { ...at, x: 9, y: 1, rotation: 90, scale: 2 })
  expect(shape.edges.map((edge) => edge.map(Math.round))).toEqual([
    [9, 1, 9, 9],
    [9, 9, 1, 9],
    [1, 9, 1, 1],
    [1, 1, 9, 1],
  ])
})

test('radius, planes, inside lights and winding select whole blockers', () => {
  expect(blockers(wall('wall', 5), torch).size).toBe(4)
  expect(blockers(wall('wall', 5), { ...torch, radius: 5.1 }).size).toBe(1)
  expect(blockers(wall('wall', 5), { ...torch, plane: 1 }).size).toBe(0)
  for (const x of [-2, 1, 40]) expect(blockers(wall('wall', x), torch).size).toBe(0)
  for (const points of [square, square.toReversed()]) {
    const shape = polygon('wall', { polygon: points, litInside: true, oneWay: true }, { ...at, x: 5, y: -2 })
    const edges = [...blockers(shape, torch).values()]
    expect(edges).toHaveLength(3)
    const sample = radialMap(edges, 32, 1024)
    expect(sample(7, 0).shadow).toBe(false)
    expect(sample(10, 0).shadow).toBe(true)
  }
  const crossed = polygon(
    'bow',
    { polygon: [square[0]!, square[2]!, square[1]!, square[3]!], litInside: true },
    { ...at, x: 5 },
  )
  expect(blockers(crossed, torch).size).toBe(4)
})

test('a face clips at one pixel and widens narrow pieces only inside that face', () => {
  expect(clip([0, 0.5, 2, 0.5], 0, 16)).toEqual({ face: 0, low: 10, high: 12, start: 2, end: 1 })
  expect(clip([0.2, 0, 0.9, 0.4], 0, 16)).toBeUndefined()
  expect(clip([2, 1, 4, 2], 0, 16)).toBeUndefined()
  expect(clip([2, 1.98, 2, 2.3], 0, 16)).toMatchObject({ low: 15, high: 16 })
  expect(texel(-1, 1, 16)).toEqual({ face: 2, column: 15, depth: 1 })
  expect(texel(1, -1, 16)).toEqual({ face: 0, column: 0, depth: 1 })
  const sample = radialMap(
    [
      [12, -48, 12, 48],
      [24, -48, 24, 48],
    ],
    128,
    1024,
  )
  expect(sample(0, 0).shadow).toBe(false)
  expect(sample(12.5, 0).shadow).toBe(false)
  expect(sample(12.51, 0).shadow).toBe(true)
  expect(sample(-20, 0).blocker).toBe(128)
})

test('Node and Bun rank by visibility, steady power and id in either input order', () => {
  const lights: Source[] = [
    { ...torch, x: 200, id: 'off', intensity: 100 },
    { ...torch, id: 'z', flicker: { amount: 5, speed: 2 } },
    { ...torch, id: 'a', radius: 16, intensity: 4 },
    { ...torch, id: 'strong', radius: 40 },
  ]
  const ids = rank(lights, view).map((light) => light.id)
  expect(ids).toEqual(['strong', 'a', 'z', 'off'])
  const script = `import {rank} from '${new URL('../src/light/rank.ts', import.meta.url).href}'
    console.log(JSON.stringify(rank(${JSON.stringify(lights.toReversed())},${JSON.stringify(view)}).map(light=>light.id)))`
  expect(JSON.parse(execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' }))).toEqual(ids)
})

test('soft shadows need a pair of samples and at least one pixel of penumbra', () => {
  const light = { ...torch, softness: 6 }
  const limits = { ...lightQualityPresets2D.medium, softSamples: 2, maximumPenumbra: 1 }
  expect(select([light], [], [], view, limits).lowered).toEqual([])
  for (const caps of [
    { ...limits, softSamples: 1 },
    { ...limits, maximumPenumbra: 0.5 },
  ]) {
    expect(select([light], [], [], view, caps).lowered).toEqual([{ setting: light.id, reason: 'softSamples' }])
  }
})

test('caps keep a prefix of whole shapes and count shared edges once', () => {
  const limits = {
    ...lightQualityPresets2D.medium,
    maximumLights: 4,
    maximumShadowLights: 2,
    maximumSegments: 7,
    maximumGroundShadows: 1,
  }
  const lights = Array.from('abcde', (id) => ({ ...torch, id, castsShadow: id !== 'a' }))
  const ground = ['z', 'a'].map((id) => ({ x: 0, y: 0, id }))
  const result = select(lights, [wall('far', 20), wall('near', 6, 1), wall('near', 6)], ground, view, limits)
  expect(result.rows.map((row) => row.light.id)).toEqual(['b', 'c'])
  expect(result.rows.map((row) => row.pieces.length)).toEqual([4, 4])
  expect(result.segments).toBe(4)
  expect(result.shadows.map((item) => item.id)).toEqual(['a'])
  expect(result.lowered.map((item) => item.setting)).toEqual(['e', 'd', 'near', 'far', 'z'])
  const spot = { ...torch, type: 'spot', innerAngle: 15, outerAngle: 35, direction: 180 } as const
  expect(select([spot], [wall('right', 6)], [], view, limits).rows[0]!.pieces).toEqual([])
})

test('ambient and sun leave all sixteen medium slots for point lights in id order', () => {
  const lamps = Array.from('abcdefghijklmnopq', (id) => ({ ...torch, id }))
  const global: Source[] = [
    { ...at, type: 'sun', colour: '#ffffff', direction: 0, elevation: 90, id: 'sun' },
    { ...at, type: 'ambient', colour: '#ffffff', id: 'sky' },
  ]
  for (const sources of [lamps, lamps.toReversed()]) {
    const { drawn, lowered } = select([...sources, ...global], [], [], view, lightQualityPresets2D.medium)
    expect(drawn.map((light) => light.id)).toEqual(['sky', 'sun', ...'abcdefghijklmnop'])
    expect(lowered.filter((item) => item.reason === 'maximumLights')).toEqual([
      { setting: 'q', reason: 'maximumLights' },
    ])
  }
})

test('only pixel art snaps corners, after turning and scaling the polygon', () => {
  const place = { ...at, x: 12.4, y: 9.4, rotation: 45, scale: 2 }
  const smooth = polygon('stone', { polygon: square }, place)
  const crisp = polygon('stone', { polygon: square }, { ...place, pixelArt: true })
  expect(crisp.edges.flat()).toEqual(smooth.edges.flat().map(Math.round))
  expect(crisp.edges[0]).toEqual([12, 9, 18, 15])
  expect(smooth.edges[0]![2]).toBeCloseTo(12.4 + 4 * Math.SQRT2, 8)
})

test('only a target limit lowers the requested level, with preset overrides applied before selection', () => {
  const options = { presets: { high: { shadowMapWidth: 2048 }, medium: { maximumLights: 12 } } }
  const fallback = choose('ultra', options, 1024)
  expect(fallback.quality).toBe('medium')
  expect(fallback.caps.maximumLights).toBe(12)
  expect(fallback.lowered).toEqual([{ setting: 'quality', reason: expect.stringContaining('1024') }])
  expect(choose('ultra', options, 2048).lowered).toEqual([])
  expect(choose('medium', options, 512).caps).toEqual(lightQualityPresets2D.low)
  expect(() => choose('low', options, 256)).toThrow('256')
})

test('a bright cone turned away ranks behind a narrow beam crossing a side and a dim lamp inside', () => {
  const beam = { ...torch, x: -20, type: 'spot', innerAngle: 1, outerAngle: 2, direction: 12, intensity: 2 } as const
  const lights = [
    { ...beam, id: 'away', direction: 180, intensity: 100 },
    { ...beam, id: 'short', radius: 11, direction: 40, intensity: 50 },
    { ...beam, id: 'across' },
    torch,
  ]
  expect(rank(lights, view).map((light) => light.id)).toEqual(['across', 'torch', 'away', 'short'])
})
