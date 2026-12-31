import { expect, test } from 'bun:test'
import { grow } from '../../../src/appearance/weather.ts'
import { adaptLook3D } from '../../../src/look/adapter.ts'
import { lookPresets, atmospherePresets } from '../../../src/look/appearance-settings.ts'
import { puddleClock } from '../../../src/look/weather/clock.ts'
import { surfaceWeather } from '../../../src/look/weather/uniforms.ts'
import { stockMaterial } from '../../../src/look/stock.ts'
import { mapRows } from '../../../src/shaders/shared/layout.ts'
import { sceneCommands3D } from '../../../src/physical/surface/scene.ts'
import { neutral3D } from '../../../src/physical/baked-light/atlas.ts'
import { passes3D, prepareMaterial3D } from '../../../src/retro/figures/order.ts'
import { vintageDefaults } from '../../../src/look-engine/grid/settings.ts'
import { paneRegion3D, paneSides } from '../../../src/surfaces/world.ts'
import { calibrationBox } from '../../fixtures/calibration/box.ts'
import { frame } from '../render-graph/frame.ts'
import type { RenderOwner } from '@automataframework/core/render'

test('puddles fill in 90 seconds of rain and drain in 240 seconds of dry weather', () => {
  for (const [previous, rain, seconds, expected] of [
    [0, 1, 45, 0.5],
    [0, 0.001, 90, 1],
    [0.9, 1, 90, 1],
    [1, 0, 120, 0.5],
    [1, 0, 240, 0],
    [0.2, 0, 300, 0],
    [0.3, 1, 0, 0.3],
    [0.3, 1, -1, 0.3],
  ] as const)
    expect(grow(previous, rain, seconds)).toBeCloseTo(expected, 9)
})

test('a shared presentation clock carries wetness across looks and resets for stills and rewinds', () => {
  const clock = puddleClock()
  const dry = { ...lookPresets.modern, atmosphere: 'day' }
  const rain = { ...lookPresets.vintage, atmosphere: 'vintage-rain' }
  const saved = JSON.stringify([dry, rain])
  const sample = (look: typeof rain) => adaptLook3D(look, 'low', false, undefined, undefined, clock)
  expect(sample(dry).grown).toBe(0)
  const wet = sample(rain)
  clock.advance(45)
  expect(wet.still).toBe(1)
  expect(wet.grown).toBe(0.5)
  const drying = sample(dry)
  clock.advance(105)
  expect(drying.still).toBe(0)
  expect(drying.grown).toBe(0.25)
  clock.reset(0.2)
  expect(sample(rain).grown).toBe(0.2)
  clock.advance(115)
  expect(wet.still).toBe(0.2)
  expect(wet.grown).toBeCloseTo(0.2 + 10 / 90)
  clock.reset()
  expect(sample(rain).grown).toBe(1)
  expect(adaptLook3D(rain, 'low', false).grown).toBe(1)
  clock.reset(0.5)
  expect(wet.still).toBe(0.5)
  clock.advance(0)
  expect(wet.still).toBe(1)
  expect(sample(dry).grown).toBe(0)
  expect(sample(dry).still).toBe(0)
  expect(JSON.stringify([dry, rain])).toBe(saved)
})

test('fine puddle drift follows world wind at two percent of its speed and freezes with the ripples', () => {
  const values = new Map<string, unknown>()
  const weather = surfaceWeather({
    globalUniforms: { declare() {}, set: values.set.bind(values) },
  } as unknown as RenderOwner)
  const air = { ...atmospherePresets.rain!, wind: { direction: 90, speed: 3 } }
  weather(air, 7, 0.25)
  expect(values.get('grown')).toBe(0.25)
  const row = values.get('surfaceRain') as number[]
  expect(row[1]).toBe(7)
  expect(row[2]).toBeCloseTo(0)
  expect(row[3]).toBeCloseTo(0.42)
  weather({ ...air, wind: { direction: 180, speed: 2 } }, 25)
  const west = values.get('surfaceRain') as number[]
  expect(west[2]).toBeCloseTo(-1)
  expect(west[3]).toBeCloseTo(0)
  weather(air, 8, undefined, true)
  expect(values.get('grown')).toBe(1)
  expect((values.get('surfaceRain') as number[]).slice(1)).toEqual([0, 0, 0])
})

test('opacity alone selects both faces and metre UV regions under both lights', () => {
  expect(paneSides(true)).toEqual(['front', 'back'])
  expect(paneSides(false)).toEqual(['none'])
  expect(paneRegion3D(new Float32Array())).toEqual([0, 0, 0, 0])
  expect(paneRegion3D(new Float32Array([1, 1, 1, 3]))).toEqual([0, 0, 0, 0])
  for (const [id, opacity] of [
    ['glass', 1],
    ['resin', 0.41],
    ['clear', 0],
  ] as const) {
    const mesh = calibrationBox({ x: 0, y: 0, z: 0 }, 2, id, 9)
    const file = { ...stockMaterial('glass'), id, opacity }
    const files = { materials: { [id]: file }, pictures: {} }
    const [modern] = sceneCommands3D([mesh], { splatLod: vintageDefaults.splatLod }, neutral3D, false, files)
    expect(modern!.blend).toBe(opacity < 1)
    const retro = prepareMaterial3D(mesh, file)
    const view = frame(16, 16)
    const draws: Float32Array[] = []
    const capture = ({ data }: { data: Float32Array }) => draws.push(data)
    const pass = passes3D([retro], vintageDefaults)(view.draws, view.camera, 16, 16, capture)
    expect(draws.length).toBe(Number(opacity === 1))
    pass.finish(capture)
    for (const data of [draws[0]!, modern!.data]) expect(data[mapRows.transmission.x]).toBeCloseTo(1 - opacity)
    if (opacity < 1) {
      expect(retro.glowRegion).toEqual([0.5, 0.5, 1, 1])
      expect(Array.from(modern!.data.slice(mapRows.pane.x, mapRows.pane.x + 4))).toEqual(retro.glowRegion!)
    }
  }
})
