import { expect, test } from 'bun:test'
import { contentValue, writeContent } from '@automataframework/core'
import { atmosphere } from '../../src/appearance/schema.ts'
import { skies } from '../../src/atmospheres/files.ts'
import { CubeTexture } from 'three/webgpu'
import { backdrop } from '../../src/shaders/sky/backdrop.ts'
import { skyTables } from '../../src/sky/tables.ts'

const scattering = {
  rayleigh: [0.0058, 0.0135, 0.0331] as [number, number, number],
  mie: 0.004,
  mieDirection: 0.8,
  ozone: 1,
  ground: [0.1, 0.1, 0.1] as [number, number, number],
}
const clock = { latitude: -90, day: 365, north: 360 }
const clouds = { cover: 1, base: 400, thickness: 85, density: 0.5, shadow: 0 }
const file = skies[1]!
const fog = { ...file.fog, scatter: 0.7, forward: 0.99, reach: 2000 }

test('atmosphere defaults preserve all eleven source files and leave weather unspecified', () => {
  expect(skies).toHaveLength(11)
  for (const preset of skies) {
    const parsed = contentValue(atmosphere, preset)
    expect(parsed.fog).toMatchObject({ scatter: 0, forward: 0, reach: 160 })
    for (const key of ['scattering', 'clock', 'clouds', 'snow', 'wetness']) expect(parsed).not.toHaveProperty(key)
    expect(JSON.parse(writeContent(atmosphere, parsed))).toEqual(preset)
  }
})

test('scattering, solar clock, fog and weather round trip with strict bounds', () => {
  const data = { ...file, scattering, fog, clock, clouds, snow: 0.1, wetness: 0 }
  expect(contentValue(atmosphere, data)).toMatchObject(data)
  expect(JSON.parse(writeContent(atmosphere, data))).toEqual(data)
  for (const invalid of [
    ...[
      { rayleigh: [1, 1] },
      { ground: [-1, 0, 0] },
      { mie: 1.01 },
      { mieDirection: 1 },
      { ozone: -0.1 },
      { extra: true },
    ].map((change) => ({ scattering: { ...scattering, ...change } })),
    ...[{ day: 0 }, { day: 366 }, { day: 2.5 }, { latitude: 91 }, { north: -1 }].map((change) => ({
      clock: { ...clock, ...change },
    })),
    ...[{ scatter: 1.01 }, { forward: 1 }, { reach: 0 }, { reach: 2001 }].map((change) => ({
      fog: { ...fog, ...change },
    })),
    ...[{ cover: -1 }, { base: -1 }, { thickness: 0 }, { density: 2 }, { shadow: -0.1 }].map((change) => ({
      clouds: { ...clouds, ...change },
    })),
    { snow: 1.1 },
    { wetness: -1 },
  ])
    expect(atmosphere.schema.safeParse({ ...data, ...invalid }).success, JSON.stringify(invalid)).toBe(false)
})

test('the sky cache compares optical values, including in-place edits, and belongs to one graph', () => {
  const { changed } = skyTables()
  const source = { scattering: structuredClone(scattering), sun: { x: 0, y: 1, z: 0, colour: [1, 1, 1], power: 1 } }
  expect(changed(source)).toBe(true)
  expect(changed(structuredClone(source))).toBe(false)
  expect(skyTables().changed(source)).toBe(true)
  source.sun.x = 0.2
  expect(changed(source)).toBe(true)
  expect(changed(source)).toBe(false)
  source.scattering.rayleigh[0] = 0.01
  expect(changed(source)).toBe(true)
  expect(changed(source)).toBe(false)
  expect(changed({ ...source, scattering: undefined })).toBe(true)
})

test('a non-HDR scattering backdrop writes the extra forward targets only when requested', () => {
  const cube = new CubeTexture()
  for (const outputs of [['owner'], ['normal', 'owner'], ['velocity', 'normal', 'owner']]) {
    const { fragmentNode } = backdrop(cube, false, outputs)
    expect(fragmentNode.has('output')).toBe(true)
    expect(fragmentNode.has('owner')).toBe(true)
    expect(fragmentNode.has('velocity')).toBe(outputs.includes('velocity'))
    expect(fragmentNode.has('normal')).toBe(outputs.includes('normal'))
  }
})
