import { expect, test } from 'bun:test'
import { stageLamps } from '../src/light/model/lamps.ts'
import { select, type Source } from '../src/light/rank.ts'
import { lightQualityPresets2D } from '../src/light/quality.ts'
import { polygon } from '../src/light/geometry/polygon.ts'
import { groundFrame } from '../src/light/model/feet.ts'

const area = { left: 10, top: 20, width: 100, height: 80 }
const view = { left: 0, top: 0, right: 200, bottom: 160 }
const layers = new Map([['wall', { order: -0.5, depth: -2 }]])
const point = {
  id: 'lamp',
  type: 'point',
  plane: -0.5,
  x: 40,
  y: 80,
  height: 30,
  radius: 40,
  colour: '#fabc78',
  intensity: 2,
  gain: 0.75,
  softness: 8,
  reach: 'scene',
} as const
const spot = { ...point, id: 'beam', type: 'spot', direction: 90, innerAngle: 60, outerAngle: 120 } as const
const sky: Source = {
  id: 'sky',
  type: 'sun',
  colour: point.colour,
  direction: 0,
  elevation: 45,
  plane: 0,
  x: 0,
  y: 0,
}
const ambient: Source = { id: 'room', type: 'ambient', colour: '#fffaaa', plane: 0, x: 0, y: 0 }
function frame(lights: Source[], lighting: string, available = 4) {
  const selection = select(lights, [], [], view, lightQualityPresets2D.low, undefined, {
    lighting,
    quality: 'low',
    available,
  })
  return { ...selection, ...stageLamps(selection, area, view.right, 10, layers) }
}

for (const lighting of ['retro', 'physical']) {
  test(lighting + ' converts output coordinates once and keeps range, plane, reach, colour and tick gain', () => {
    const result = frame([point, ambient, sky, { ...point, id: 'torch', castsShadow: false, reach: 'plane' }], lighting)
    expect(result.pixelsPerUnit).toBe(20)
    expect(result.lamps).toHaveLength(2)
    expect(result.lamps[0]).toEqual({
      id: 'lamp',
      plane: -0.5,
      position3D: { x: 3, y: -6, z: -0.5 },
      range: 2.5,
      colour: point.colour,
      intensity: 1.5,
      softness: 8,
      radius: 40,
      scene: true,
      row: 0,
    })
    expect(result.lamps[1]).toMatchObject({ row: -1, scene: false })
    expect(result.lowered).toEqual([{ setting: 'lamp', reason: 'softSamples' }])
    const ground = groundFrame(result, 512)({ x: 80, y: 80, width: 16, height: 24, plane: 0, pixelArt: true })
    expect(ground.silhouettes[0]?.light).toBe(sky)
    expect(frame([ambient], lighting).drawn).toEqual([])
  })
  test(lighting + ' gives the remaining three slots to ranked lamps before assigning rows', () => {
    const lights = [2, 5, 4, 1, 6, 3].map((intensity) =>
      Object.assign({}, point, {
        id: String(intensity),
        intensity,
        gain: 7 - intensity,
        softness: 0,
      }),
    )
    const result = frame(lights, lighting, 3)
    expect(result.lamps.map(({ id, row }) => [id, row])).toEqual([
      ['6', 0],
      ['5', 1],
      ['4', 2],
    ])
    expect(result.lowered).toEqual(['3', '2', '1'].map((setting) => ({ setting, reason: 'passes.lights' })))
  })
}

test('Vintage transforms the rotated spot into a world axis and half-angle cosines', () => {
  const lamp = frame([spot], 'retro').lamps[0]!
  expect(lamp.direction3D?.x).toBeCloseTo(0)
  expect(lamp.direction3D?.y).toBe(-1)
  expect(lamp.direction3D?.z).toBe(0)
  expect(lamp.cone?.inner).toBeCloseTo(Math.sqrt(3) / 2)
  expect(lamp.cone?.outer).toBeCloseTo(0.5)
})

test('Modern rejects spots before the cap and other looks report the actual fallback', () => {
  const modern = frame([spot, point], 'physical', 1)
  expect(modern.lamps.map((lamp) => lamp.id)).toEqual(['lamp'])
  expect(modern.lowered).toContainEqual({ setting: 'beam', reason: expect.stringContaining('spot') })
  expect(frame([point], 'plain').lamps).toEqual([])
  expect(frame([point], 'other').lamps[0]?.row).toBe(-1)
})

for (const lighting of ['retro', 'physical']) {
  test(lighting + ' uses the same blocker row for feet and the floor, with no second shadow behind the post', () => {
    const post = polygon(
      'post',
      {
        polygon: [
          { x: -2, y: -7 },
          { x: 2, y: -7 },
          { x: 2, y: 7 },
          { x: -2, y: 7 },
        ],
      },
      { x: 56, y: 80, plane: point.plane, scale: 1, rotation: 0 },
    )
    const light = { ...point, bands: 4, falloff: 'none' as const, softness: 0 }
    const selection = select([light], [post], [], view, lightQualityPresets2D.medium, undefined, {
      lighting,
      quality: 'medium',
      available: 16,
    })
    expect(selection.rows[0]!.pieces.length).toBeGreaterThan(0)
    expect(selection.rows[0]!.light.bands).toBeUndefined()
    expect(selection.rows[0]!.light.falloff).toBeUndefined()
    const project = groundFrame(selection, 1024)
    const at = { x: 68, y: 80, width: 6, height: 16, plane: point.plane, pixelArt: true }
    expect(project(at)).toMatchObject({ silhouettes: [], blob: undefined })
    expect(project({ ...at, plane: 0 }).silhouettes[0]?.row).toBe(-1)
    const edge = project({ ...at, y: 100 })
    expect(edge.silhouettes[0]?.row).toBe(0)
    expect(edge.silhouettes[0]?.fade).toBeCloseTo((1 - (28 * 28 + 20 * 20) / 1600) ** 2)
  })
}
