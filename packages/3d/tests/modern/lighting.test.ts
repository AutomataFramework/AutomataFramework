import { lightOffset } from '../../src/shaders/shared/shadows/layout.ts'
import { lantern, lampPower } from '../../src/light/lamps.ts'
import { qualityPresets } from '../../src/scene.ts'
import { films, suns } from './presets.ts'
import { test, expect } from 'bun:test'
import { lights3D } from '../../src/physical/lights/lights.ts'
import { skyCubes3D } from '../../src/sky/gradient/cube.ts'
import { intersects3D } from '../../src/physical/lights/bounds.ts'
import { sunlight3D, sky3D, skyClear3D } from '../../src/sky/gradient/sky.ts'
import { filmData3D } from '../../src/look-engine/surface/grade.ts'
import { directionalEnergy3D } from '../../src/materials/energy.ts'
import { cascade3D, pointView3D } from '../../src/physical/lights/matrices.ts'
import type { Command3D } from '../../src/physical/vertices/vertices.ts'
test('sky cubes are cached per owner, including frozen settings', () => {
  const settings = Object.freeze({})
  const sun = sunlight3D()
  const cube = skyCubes3D(settings)(8, sun)
  expect(skyCubes3D(settings)(8, sun)).toBe(cube)
  expect(skyCubes3D({})(8, sun)).not.toBe(cube)
})
const environment = skyCubes3D({})
const origin = { x: 0, y: 0, z: 0 }
const point = { ...lantern(origin, 'none', 400, 2, [1, 0.5, 0.2]), shadow: true }
test('RST-54 forward and clustered limits, cascade splits and local shadow slots', () => {
  const points = Array.from({ length: 260 }, () => ({ ...point }))
  for (const [index, tier] of (['low', 'medium', 'high', 'ultra'] as const).entries()) {
    const { data, slots, splits, update, caps } = lights3D(qualityPresets[tier], { points })
    expect(data[3]).toBe([4, 16, 64, 240][index]!)
    expect(slots.length).toBe([0, 0, 4, 8][index]!)
    expect(Math.ceil(slots.length / 4)).toBe(caps.atlases)
    expect(splits).toEqual([[16], [8, 16], [8, 16, 32], [8, 16, 32, 64]][index]!)
    expect(update(origin)).toHaveLength(index + 1)
    expect(data[96]).toBe(index < 2 ? 0 : 1)
    expect(data[96 + slots.length * 16]).toBe(0)
  }
})
test('a fitted sun map reserves one layer before local shadows without cascade splits', () => {
  const passes = { ...qualityPresets.medium, sunShadow: 'map' as const, shadowCascades: 1, localShadows: 2 }
  const { data, slots, splits, update } = lights3D(passes, { points: [point] })
  expect(update(origin)).toEqual([])
  expect(splits).toEqual([])
  expect(slots).toEqual([point])
  expect(data[lightOffset.cascadeCount]).toBe(1)
})
test('sun projection is stable through subtexel motion and advances by a texel', () => {
  const sun = { x: 0, y: 0, z: 1 }
  const view = (x: number) => cascade3D({ ...origin, x }, sun, 8, 1024)
  expect(view(0.007)).toEqual(view(0))
  expect(view(0.016)[12]).toBe(-2 / 1024)
  for (let face = 0; face < 6; face++) {
    const matrix = pointView3D(point, face)
    expect(matrix[(face >> 1) * 4 + 3]).toBe(face % 2 ? -1 : 1)
    expect(matrix[14]).toBeCloseTo(-0.03)
  }
})
test('cluster sphere intersects a cell face but misses its more distant corner', () => {
  const command = {
    atlas: {},

    vertices: new Float32Array([1, 1, 1, ...Array(14).fill(0), 3, 3, 3, ...Array(14).fill(0)]),
  } as Command3D
  expect(intersects3D(command, { ...point, range: 1.5 })).toBe(false)
  expect(intersects3D(command, { ...point, range: 1.5, position3D: { x: 0, y: 2, z: 2 } })).toBe(true)
})
test('image light broadens the sun peak and conserves a white reflector across the split sum', () => {
  const sun = sunlight3D()
  let last = Infinity
  for (let i = 1; i <= 10; i++) {
    const peak = sky3D(sun, sun.x, sun.y, sun.z, i / 10)[2]!
    expect(peak).toBeLessThan(last)
    last = peak
    const table = directionalEnergy3D(i / 10)
    for (let j = 0; j < 40; j += 2) {
      const energy = table[j]!,
        loss = 1 - energy
      for (const f0 of [0.04, 0.5, 1]) {
        const reflected = f0 * energy + (1 - f0) * table[j + 1]! + (f0 * f0 * loss) / (1 - (1 - f0) * loss)
        expect(reflected).toBeLessThanOrEqual(1)
        if (f0 === 1) expect(reflected).toBe(1)
      }
    }
  }
})
test('dark sky texels retain ground colour within half a square-root encoding step', () => {
  const sun = sunlight3D()
  const cube = environment(64, sun)
  const ground = cube.faces.find(({ face, level }) => face === 3 && level === 0)!
  const length = Math.sqrt(1 + 2 / 64 ** 2)
  const colour = sky3D(sun, 1 / (64 * length), -1 / length, -1 / (64 * length), 0)
  for (const [channel, value] of colour.entries()) {
    const encoded = ground.pixels[4 * (32 * 64 + 32) + channel]!
    expect(Math.abs(4 * (encoded / 255) ** 2 - value)).toBeLessThan(0.0024)
  }
})
test('RST-47 all cube faces and mips are included in the texture byte count', () => {
  const cube = environment(64, sunlight3D())
  const bytes = cube.bytes
  expect(bytes).toBe(cube.faces.reduce((sum, face) => sum + face.pixels.byteLength, 0))
  expect(bytes).toBe(6 * 4 * (4096 + 1024 + 256 + 64 + 16 + 4 + 1))
})

test('sky uploads track changes to sun values and preserve the Day bake on return', () => {
  const sun = structuredClone(suns.day)
  const lights = lights3D(qualityPresets['medium'], { sun })
  const cube = () => environment(8, lights.sun).faces.map(({ pixels }) => pixels)
  const day = cube()
  const uploads: number[] = []
  const draw = () => lights.update(origin, (current) => uploads.push(current.ambient))
  draw()
  sun.direction = { ...sun.direction }
  draw()
  expect(uploads).toEqual([])
  sun.direction.x *= -1
  draw()
  sun.kelvin = 4000
  draw()
  sun.lux = suns.night.lux
  draw()
  sun.ambient = suns.night.ambient!
  draw()
  draw()
  expect(uploads).toEqual([1, 1, 1, suns.night.ambient!])
  expect(lights.data[83]).toBeCloseTo(uploads[3]!)
  for (const [index, pixels] of cube().entries()) {
    expect(pixels).not.toEqual(day[index])
  }
  Object.assign(sun, suns.day)
  draw()
  expect(lights.data[83]).toBe(1)
  expect(cube()).toEqual(day)
})

test('replacing live point lights reassigns shadow slots and removes stale lights', () => {
  const settings = { points: [point] }
  const lights = lights3D(qualityPresets['high'], settings)
  lights.update(origin)
  const next = { ...point, power: lampPower(1200) }
  settings.points = [{ ...point, shadow: false }, next]
  lights.update(origin)
  expect(lights.slots).toEqual([next])
  expect([lights.data[3], lights.data[15], lights.data[96], lights.data[112]]).toEqual([2, 1, 0, 1])
  settings.points = []
  lights.update(origin)
  expect([lights.data[3], lights.data[15]]).toEqual([0, 0])
})

test('sky cube mipmaps survive a mood cycle and distinguish resolution and sunlight', () => {
  const day = sunlight3D(suns.day)
  const first = environment(8, day)
  for (const mood of Object.values(suns)) environment(8, sunlight3D(mood))
  expect(environment(8, structuredClone(day))).toBe(first)
  expect(environment(16, day)).not.toBe(first)
  for (const change of [{ x: -day.x }, { power: 0 }, { ambient: 0 }, { colour: [1, 0, 0] }])
    expect(environment(8, { ...day, ...change })).not.toBe(first)
  for (let i = 0; i < 15; i++) environment(8, { ...day, power: 100 + i })
  expect(environment(8, day)).not.toBe(first)
})

test('sky preserves Day calibration and follows the fog and grade in every mood', () => {
  const day = filmData3D(films.day)
  expect(skyClear3D(day, false)).toEqual([0.84, 0.9, 0.95, 1])
  expect(skyClear3D(day, true)).toEqual([0.44, 0.65, 0.98, 1])
  for (const hdr of [false, true]) {
    const colours = new Set<string>()
    function sky(mood: keyof typeof films) {
      const data = filmData3D(films[mood])
      const colour = skyClear3D(data, hdr)
      if (hdr) expect(colour).toEqual([data[20]!, data[21]!, data[22]!, 1])
      expect(colour[3]).toBe(1)
      colours.add(colour.join())
      return colour
    }
    const dusk = sky('dusk'),
      night = sky('night'),
      rain = sky('rain'),
      fog = sky('fog')
    expect(colours.size).toBe(4)
    expect(dusk[0]).toBeGreaterThan(dusk[1])
    expect(dusk[1]).toBeGreaterThan(dusk[2])
    for (const colour of [night, rain, fog]) {
      expect(colour[0]).toBeLessThan(colour[1])
      expect(colour[1]).toBeLessThan(colour[2])
    }
    expect(night[2]).toBeLessThan(0.5)
    expect(night[0]).toBeLessThan(0.12)
    expect(fog[0]).toBeGreaterThan(rain[0])
    expect(fog[2] - fog[0]).toBeLessThan(0.25)
  }
  const dim = filmData3D({ grade: { exposure: -2 } })
  expect(skyClear3D(dim, false)[0]).toBeLessThan(0.5)
})

test('Modern packs contacts after the active light slots at every level', () => {
  const pool = { position3D: { x: 2, y: 1, z: 3 }, radius: 0.5, strength: 0.75 }
  for (const passes of Object.values(qualityPresets)) {
    pool.strength = 0.75
    const lighting = lights3D(passes, { contactPools: [pool] })
    const offset = (21 + 4 * Math.min(240, passes.lights)) * 4
    lighting.update(pool.position3D)
    expect(Array.from(lighting.data.subarray(offset, offset + 5))).toEqual([2, 1, 3, 0.5, 0.75])
    pool.strength = 0
    lighting.update(pool.position3D)
    expect(lighting.data[offset + 4]).toBe(0)
  }
})
