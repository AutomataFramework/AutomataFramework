import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { atmospherePresets, blendAtmosphere3D, sunDirection3D, type Atmosphere } from '../../src/index.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import { clockDigest, expectedDigest } from './clock-samples.ts'

const clock = { latitude: 45, day: 172, north: 0 }
test('10,000 solar directions have the same binary64 digest in Node and Bun', async () => {
  expect(await clockDigest()).toBe(expectedDigest)
  const source = new URL('./clock-samples.ts', import.meta.url).href
  const script = 'import { clockDigest } from ' + JSON.stringify(source) + '; console.log(await clockDigest())'
  expect(execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' }).trim()).toBe(expectedDigest)
})

test('solar noon, seasons, rotation and midnight agree in a right-handed frame', () => {
  const noon = sunDirection3D(12, clock)
  expect(noon.y).toBeGreaterThan(sunDirection3D(6, clock).y)
  expect(noon.y).toBeGreaterThan(sunDirection3D(18, clock).y)
  expect(noon.y).toBeGreaterThan(sunDirection3D(12, { ...clock, day: 355 }).y)
  expect(noon.z).toBeLessThan(0)
  const morning = sunDirection3D(8, clock)
  expect(morning.x).toBeLessThan(0)
  const rotated = sunDirection3D(8, { ...clock, north: 90 })
  expect(rotated.x).toBeCloseTo(morning.z, 14)
  expect(rotated.y).toBe(morning.y)
  expect(rotated.z).toBeCloseTo(-morning.x, 14)
  expect(sunDirection3D(24, clock)).toEqual(sunDirection3D(0, clock))
  expect(sunDirection3D(-1, clock)).toEqual(sunDirection3D(23, clock))
  for (const day of [1, 172, 365]) {
    const date = { ...clock, day }
    expect(sunDirection3D(4, date)).toEqual(sunDirection3D(4, { ...date, day: day + 365 }))
    for (const latitude of [-90, 0, 45, 90])
      for (let hour = 0; hour < 24; hour++) {
        const { x, y, z } = sunDirection3D(hour, { ...date, latitude })
        expect(x * x + y * y + z * z).toBeCloseTo(1, 13)
      }
  }
})

const day = atmospherePresets.day!
const from: Atmosphere = {
  ...day,
  time: 6,
  lightKey: 'morning',
  clock: { latitude: 40, day: 170, north: 350 },
  fog: { ...day.fog, scatter: 0, forward: 0, reach: 100 },
  scattering: { rayleigh: [0, 0, 0], mie: 0, mieDirection: 0, ozone: 0, ground: [0, 0, 0] },
  clouds: { cover: 0, base: 100, thickness: 50, density: 0, shadow: 0 },
  snow: 0,
  wetness: 0,
}
const to: Atmosphere = {
  ...atmospherePresets.dusk!,
  time: 18,
  lightKey: 'evening',
  clock: { latitude: 50, day: 174, north: 10 },
  fog: { ...day.fog, scatter: 1, forward: 0.8, reach: 300 },
  scattering: { rayleigh: [0.01, 0.02, 0.03], mie: 0.02, mieDirection: 0.6, ozone: 1, ground: [0.6, 0.4, 0.2] },
  clouds: { cover: 1, base: 300, thickness: 150, density: 0.8, shadow: 0.6 },
  snow: 0.6,
  wetness: 1,
}

test('keyed air blends every optical and weather field without changing either file or its bake', () => {
  const original = structuredClone([from, to])
  expect(blendAtmosphere3D(from, to, 0)).toBe(from)
  expect(blendAtmosphere3D(from, to, 1)).toBe(to)
  expect(blendAtmosphere3D({ ...from, time: 23 }, { ...to, time: 1 }, 0.5).time).toBe(0)
  expect(blendAtmosphere3D({ ...from, time: 0 }, { ...to, time: 24 }, 0.5).time).toBe(12)
  const middle = blendAtmosphere3D(from, to, 0.5)
  expect(middle).toMatchObject({
    time: 12,
    lightKey: 'morning',
    clock,
    fog: { scatter: 0.5, forward: 0.4, reach: 200 },
    scattering: { rayleigh: [0.005, 0.01, 0.015], mie: 0.01, mieDirection: 0.3, ozone: 0.5, ground: [0.3, 0.2, 0.1] },
    clouds: { cover: 0.5, base: 200, thickness: 100, density: 0.4, shadow: 0.3 },
    snow: 0.3,
    wetness: 0.5,
    sun: { lux: 74500, kelvin: 4600 },
  })
  const files = {
    looks: new Map(),
    atmospheres: new Map([
      [from.id, from],
      [to.id, to],
    ]),
  }
  for (const strength of [0, 0.5, 1]) {
    const look = adaptLook3D({ ...lookPresets.modern, atmosphere: from.id }, 'medium', false, files, {
      id: to.id,
      strength,
    })
    expect(look.air.sun?.direction3D).toEqual(sunDirection3D(look.air.time, look.air.clock!))
    expect(look.key).toEqual({ from: 'morning', to: 'evening', mix: strength })
  }
  expect([from, to]).toEqual(original)
})

test('omitted fields blend from Earth, clear skies and rain-driven wetness', () => {
  const middle = blendAtmosphere3D({ ...day, rain: 0.4 }, to, 0.5)
  expect(middle.scattering?.mie).toBeCloseTo((0.003996 + 0.02) / 2, 12)
  expect(middle.clouds).toEqual({ ...to.clouds!, cover: 0.5 })
  expect(middle.wetness).toBeCloseTo(0.7)
  expect(middle.snow).toBe(0.3)
  expect(middle.clock).toEqual(to.clock)
  const plain = blendAtmosphere3D(day, atmospherePresets.dusk!, 0.5)
  for (const key of ['clock', 'scattering', 'clouds', 'snow', 'wetness']) expect(plain).not.toHaveProperty(key)
})
