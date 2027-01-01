import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { atmospherePresets, lookPresets, blendAtmosphere } from '../../src/look/appearance-settings.ts'
import { surfaceWeather } from '../../src/weather/uniforms.ts'
import { seeds } from '../../src/weather/sheets.ts'

function fixture() {
  const names = new Set<string>()
  const values = new Map<string, number | readonly number[]>()
  const write = surfaceWeather({
    globalUniforms: { declare: names.add.bind(names), set: values.set.bind(values) },
  } as unknown as RenderOwner)
  return { write, values, names }
}

test('wetness follows rain unless explicitly overridden, including zero and blended endpoints', () => {
  const { values, write } = fixture()
  const air = { ...atmospherePresets.day!, rain: 0.8 }
  expect(write(air).legacy).toBe(true)
  expect(values.get('rainStrength')).toBe(0.8)
  expect(values.get('wetness')).toBe(0.8)
  expect(values.get('snowStrength')).toBe(0)
  const dry = { ...air, wetness: 0, snow: 0.6 }
  write(dry)
  expect(values.get('grown')).toBe(0)
  expect(values.get('wetness')).toBe(0)
  expect(values.get('rainStrength')).toBe(0.8)
  write(blendAtmosphere(air, dry, 0.5))
  expect(values.get('wetness')).toBe(0.4)
  expect(values.get('snowStrength')).toBe(0.3)
  const file = { ...air, rain: 0, wetness: 1 }
  const frame = adaptLook3D({ ...lookPresets.modern, atmosphere: file.id }, 'low', false, {
    looks: new Map(),
    atmospheres: new Map([[file.id, file]]),
  })
  expect(frame.still).toBe(1)
  expect(frame.grown).toBe(1)
})

test('a clear start allocates only the original surface inputs and a thaw clears the weather values', () => {
  const { write, values, names } = fixture()
  write()
  const clear = { ...atmospherePresets.day!, rain: 0, snow: 0 }
  write(clear)
  expect([...names]).toEqual(['grown', 'surfaceRain', 'windDirection', 'windSpeed', 'windTime'])
  write({ ...clear, rain: 0.3, snow: 1 })
  expect(values.get('snowStrength')).toBe(1)
  write(clear)
  for (const name of ['rainStrength', 'snowStrength', 'wetness']) {
    expect(names.has(name)).toBe(true)
    expect(values.get(name)).toBe(0)
  }
})

test('sheet seeds repeat, and less motion holds the same wind and precipitation clock', () => {
  const { values, write } = fixture()
  const air = { ...atmospherePresets.rain!, snow: 1, wind: { direction: 23, speed: 2 } }
  for (const kind of ['rain', 'snow', 'spindrift'] as const) expect(seeds(kind)).toEqual(seeds(kind))
  write(air, 3, 1, true)
  const frozen = values.get('surfaceRain')
  write(air, 7, 1, true)
  expect(values.get('surfaceRain')).toEqual(frozen)
  write(air, 7, 1, false)
  expect(values.get('surfaceRain')).not.toEqual(frozen)
  write(air, 7, 1, true, { rain: false, wetness: false })
  expect(values.get('rainStrength')).toBe(0)
  expect(values.get('wetness')).toBe(0)
  expect(values.get('snowStrength')).toBe(1)
})
