import { expect, test } from 'bun:test'
import { retroLight3D, type RetroLight3D } from '../../../src/scene.ts'
import { lighting } from '../../fixtures/beautify/rooms.ts'
const frame: RetroLight3D = {
  mode: 'retro',
  sun: 1,
  level: 0.2,
  direction3D: { x: 0, y: 1, z: 0 },
  tint: { red: 0, green: 0, blue: 0 },
}
const point = (x: number) => ({ x, y: 1, z: 0 })
test('BFY-27 a figure feathers all retro channels over the inside half metre', () => {
  const area = lighting.areas[0]!
  const sample = (x: number) => retroLight3D({ areas: [area], lamps: [] }, point(x), frame, true)
  expect(area.lighting).toEqual(sample(-2))
  expect(sample(0)).toEqual(frame)
  expect(sample(-0.25)).toEqual({
    mode: 'retro',
    level: 0.5,
    sun: 0.75,
    direction3D: { x: 0, y: 0.5, z: 0.5 },
    tint: { red: 0.5, green: 212 / 510, blue: 146 / 510 },
  })
  expect(sample(-0.25)).toEqual(sample(-0.25))
  expect(lighting.areas[1]!.lighting).toEqual(retroLight3D(lighting, point(0), frame, true))
})
test('BFY-28 walls on either side keep their light as a figure passes', () => {
  for (const x of [-2, -0.25, 0, 0.25, 2]) {
    retroLight3D(lighting, point(x), frame, true)
    expect(lighting.areas[0]!.lighting).toEqual(retroLight3D(lighting, point(-0.01), frame))
    expect(lighting.areas[1]!.lighting).toEqual(retroLight3D(lighting, point(0.01), frame))
  }
})
