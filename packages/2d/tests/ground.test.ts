import { expect, test } from 'bun:test'
import { groundFrame } from '../src/light/model/feet.ts'
import { polygon } from '../src/light/geometry/polygon.ts'
import { lightQualityPresets2D } from '../src/light/index.ts'
import { select, type Source } from '../src/light/rank.ts'

const feet = { x: 0, y: 0, width: 32, height: 48, plane: 0, pixelArt: false }
const sun = { type: 'sun', id: 'sun', direction: 90, elevation: 45, x: 0, y: 0, colour: '#ffffff', plane: 0 } as const
const point = {
  type: 'point',
  id: 'a',
  x: 0,
  y: -64,
  radius: 128,
  plane: 0,
  colour: '#ffffff',
  falloff: 'smooth',
} as const
const frame = (...drawn: Source[]) => groundFrame({ drawn, rows: [], lowered: [] }, 1024)

for (const facing of ['card', 'light'] as const)
  for (const sign of [-1, 1]) {
    test(facing + ' projection follows all four corners at vertical sign ' + sign, () => {
      for (const light of [
        { ...sun, direction: sign * 90 },
        { ...point, y: -sign * 64, height: 64 },
      ]) {
        const result = frame(light)(feet, { facing, anchor: [0.25, 0.75] })
        const side = facing === 'card' ? 1 : -sign
        const expected = [-8 * side, 18 * sign, 24 * side, 18 * sign, -8 * side, -6 * sign, 24 * side, -6 * sign]
        const actual = result.silhouettes[0]!.corners
        expect(actual).toHaveLength(8)
        actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index]!, 8))
      }
    })
  }
test('an oblique beam clamps length, snaps corners and leaves the contact ellipse level', () => {
  const result = frame({ ...point, x: -48 })(
    { ...feet, pixelArt: true, x: 0.1, y: 0.1 },
    { maximumLength: 20, contact: 0.9 },
  )
  expect(result.silhouettes[0]!.corners).toEqual([25, 3, -1, 13, 13, -5, -13, 5])
  expect(result.blob!.corners).toEqual([-14, 7, 15, 7, -14, -7, 15, -7])
})
test('a two-pixel walk under three torches crosses ranks without a pop', () => {
  const lights = Array.from([-84, 0, 84], (x, index) => ({ ...point, x, y: 0, id: String(index) }))
  const draw = frame(...lights)
  let previous = [0, 0, 0, 0],
    maximum = 0
  const leaders = new Set<string>()
  for (let x = -220; x <= 220; x += 2) {
    const { silhouettes, blob } = draw({ ...feet, x })
    if (silhouettes[0]) leaders.add(silhouettes[0].light.id)
    const next = [0, 0, 0, blob?.base ?? 0]
    for (const cast of silhouettes) next[Number(cast.light.id)] = cast.base * cast.fade
    maximum = Math.max(maximum, ...next.map((value, index) => Math.abs(value - previous[index]!)))
    previous = next
  }
  expect(leaders.size).toBe(3)
  expect(maximum).toBeGreaterThan(0)
  expect(maximum).toBeLessThanOrEqual(0.035)
})
test('id breaks ties, third weight fades both casts and the nearest weak light holds the blob', () => {
  const other = { ...point, id: 'b', y: 64 }
  const first = frame(point, other)(feet)
  expect(frame(other, point)(feet)).toEqual(first)
  expect(first.silhouettes.map((cast) => cast.light.id)).toEqual(['a', 'b'])
  expect(first.silhouettes.map((cast) => cast.base)).toEqual([0.175, 0.175])
  expect(frame(point, other, { ...point, id: 'c' })(feet).silhouettes).toEqual([])
  const weak = { ...point, y: -32, intensity: 0.01 }
  const ranked = frame(weak, other)(feet)
  expect(ranked.ranked[0]!.light.id).toBe('b')
  expect(ranked.blob!.base).toBeCloseTo(0.35 * (1 - 0.25 ** 2) ** 2)
  const three = frame(weak, other, point)(feet)
  expect(three.silhouettes[0]!.base).toBeCloseTo((0.35 * (0.5625 - 0.01 * (1 - 0.25 ** 2) ** 2)) / 1.125, 9)
})
test('a named light at zero stays off, a dark sun yields to a torch and overhead lights only hold contact', () => {
  for (const source of [point, sun]) {
    const off = { ...source, intensity: 0 }
    const other = { ...point, id: 'b' }
    expect(frame(off)(feet)).toMatchObject({ silhouettes: [], blob: undefined })
    expect(frame(off, other)(feet, { light: source.id })).toMatchObject({ silhouettes: [], blob: undefined })
    expect(frame(off, other)(feet)).toEqual(frame(other)(feet))
  }
  for (const lamp of [
    { ...sun, elevation: 90 },
    { ...point, y: 0 },
  ]) {
    const result = frame(lamp)(feet)
    expect(result.silhouettes).toEqual([])
    expect(result.blob?.base).toBe(0.35)
  }
  expect(frame({ ...point, gain: 0 })(feet).silhouettes[0]!.base).toBe(0.35)
  expect(frame(point)(feet, { contact: 0 }).blob).toBeUndefined()
})
function pillarFrame() {
  const pillar = polygon(
    'pillar',
    {
      polygon: [
        { x: -10, y: -32 },
        { x: 10, y: -32 },
        { x: 10, y: -28 },
        { x: -10, y: -28 },
      ],
    },
    { ...feet, rotation: 0, scale: 1 },
  )
  const view = { left: -128, top: -128, right: 128, bottom: 128 }
  return groundFrame(select([point], [pillar], [], view, lightQualityPresets2D.medium), 1024)
}
test('a left anchor exposes the right side of the feet beside a pillar', () => {
  const draw = pillarFrame()
  expect(draw(feet).silhouettes).toEqual([])
  const exposed = draw(feet, { anchor: [0, 1] })
  expect(exposed.silhouettes).toHaveLength(1)
  expect(exposed.blob?.base).toBeGreaterThan(0)
})
test('the foot strip follows a pillar edge monotonically at both floor angles', () => {
  const draw = pillarFrame()
  for (const flatten of [0.5, 0.15]) {
    const blocked = draw(feet, { flatten })
    expect(blocked.ranked[0]!.stand).toBe(0)
    expect(blocked.silhouettes).toEqual([])
    expect(blocked.blob).toBeUndefined()
    let last = 0
    for (let x = 2; x <= 48; x += 2) {
      const stand = draw({ ...feet, x }, { flatten }).ranked[0]!.stand
      expect(stand - last).toBeGreaterThanOrEqual(0)
      expect(stand - last).toBeLessThanOrEqual(2 / 32 + 1 / 16)
      last = stand
    }
    expect(last).toBe(1)
  }
})
test('an empty face, another plane and the end of a radius cannot supply a shadow', () => {
  const spot = { ...point, type: 'spot', direction: 0, outerAngle: 45, innerAngle: 20 } as const
  for (const light of [spot, { ...point, plane: 1 }, { ...point, radius: 64 }])
    expect(frame(light)(feet)).toMatchObject({ silhouettes: [], blob: undefined })
  expect(frame({ ...point, plane: 1, reach: 'scene' })(feet).silhouettes).toHaveLength(1)
})
