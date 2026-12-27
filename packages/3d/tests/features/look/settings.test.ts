import { expect, test } from 'bun:test'
import {
  lookSettings,
  lookPresets,
  gradeData3D,
  gradeOf,
  atmospherePresets,
  blendAtmosphere,
  look as lookKind,
  type LookChanges,
} from '../../../src/index.ts'
import { contentValue, writeContent } from '@automataframework/core'
import { lookNotes } from '../../../src/scene.ts'
import { grades } from '../../modern/presets.ts'
test('RST-112 frozen looks keep independent controls across a lighting change', () => {
  for (const name of ['vintage', 'modern'] as const) {
    expect(lookSettings(name)).toEqual(lookPresets[name])
    expect(Object.isFrozen(lookPresets[name])).toBe(true)
    expect(Object.isFrozen(lookPresets[name].filters[0]!.settings)).toBe(true)
  }
  const night = lookSettings('vintage', {
    atmosphere: 'vintage-night',
    textures: 'palette',
    textureFilter: 'nearest',
    edges: true,
  })
  expect(lookSettings(night, { lighting: 'physical' })).toEqual({ ...night, lighting: 'physical' })
  for (const [key, value] of Object.entries({
    shadowCascades: 2,
    mood: 'late',
    filter: 'constructor',
    textureFilter: 'auto',
    textures: 'raw',
    lessMotion: 1,
    edges: 1,
    toneMap: 'agx',
    splatSky: 2,
    gridLines: -1,
  })) {
    expect(() => lookSettings('vintage', { [key]: value } as LookChanges)).toThrow(key)
  }
  for (const [name, value] of Object.entries({
    gamma: 0.009,
    tint: 2,
    gain: NaN,
    grain: -1,
    lift: Infinity,
    unknown: 1,
  })) {
    expect(() =>
      lookSettings('modern', { filters: [{ id: 'grade', name: 'grade', on: true, settings: { [name]: value } }] }),
    ).toThrow(name)
  }
})
test('old look files drop the retired display setting and report it once', () => {
  const removedScreen = ['hy', 'bridScreen'].join('')
  const legacy = { format: 1, kind: 'look3D', id: 'custom', preset: 'vintage', mood: 'night' }
  for (const original of [legacy, lookPresets.vintage, lookPresets.modern]) {
    for (const enabled of [false, true]) {
      const file = Object.freeze({ ...original, [removedScreen]: enabled })
      const loaded = contentValue(lookKind, file)
      expect(loaded).toEqual(contentValue(lookKind, original))
      expect(writeContent(lookKind, loaded)).not.toContain(removedScreen)
      expect(lookNotes(file)).toEqual([...lookNotes(original), removedScreen + ' was removed.'])
      expect(() => contentValue(lookKind, { ...file, otherScreen: true })).toThrow()
    }
  }
  expect(() => lookSettings('vintage', { [removedScreen]: true } as LookChanges)).toThrow(removedScreen)
})

test('format one imports the old mood in its lighting set and writes only changed cells', () => {
  for (const preset of ['modern', 'vintage']) {
    const file = {
      format: 1,
      kind: 'look3D',
      id: 'custom',
      preset,
      mood: 'night',
      filter: 'warm',
      grade: { temperature: 0.5 },
    }
    const look = contentValue(lookKind, file)
    expect(look.atmosphere).toBe(preset === 'modern' ? 'night' : 'vintage-night')
    expect(look.filters[0]!.settings).toMatchObject({ temperature: 0.5, tint: 0.06 })
    expect(contentValue(lookKind, JSON.parse(writeContent(lookKind, look)))).toEqual(look)
  }
  const file = { ...lookPresets.modern, preset: 'a label', passes: { high: { bloom: 2 } } }
  const look = contentValue(lookKind, file)
  expect(JSON.parse(writeContent(lookKind, look))).toEqual(file)
  expect(look.passes.low.bloom).toBe(0)
  expect(look.passes.high.lights).toBe(64)
  for (const change of [
    { shadowCascades: 5 },
    { resolutionScale: 0 },
    { resolutionScale: Infinity },
    { motionBlur: true },
    { reflections: true },
  ]) {
    expect(() => contentValue(lookKind, { ...file, passes: { low: change } })).toThrow()
  }
})
test('legacy filters only select grades and pass edits preserve vintage bloom', () => {
  const file = { format: 1, kind: 'look3D', id: 'custom', preset: 'modern' }
  expect(contentValue(lookKind, { ...file, filter: 'vintage' }).filters[0]!.settings).toEqual({})
  const vintage = contentValue(lookKind, { ...file, preset: 'vintage', resolutionScale: 0.75 })
  for (const level of Object.values(vintage.passes)) expect(level).toMatchObject({ bloom: 1, resolutionScale: 0.75 })
})
test('sunlight and ambient light fade together when one sky has no sun', () => {
  const { sun, ...sky } = atmospherePresets.day!
  const { ambient: _ambient, ...light } = sun!
  const day = { ...sky, sun: { ...light, lux: 47500 } }
  expect(blendAtmosphere(day, sky, 0.75).sun).toMatchObject({ lux: 11875, ambient: 0.125 })
  const dawn = { ...sky, sun: { ...day.sun, ambient: 0.8 } }
  expect(blendAtmosphere(sky, dawn, 0.25).sun).toMatchObject({ lux: 11875, ambient: 0.2 })
})
test('weather mixes the air before a look overrides or disables its grade', () => {
  const a = atmospherePresets.day!,
    b = atmospherePresets.dusk!
  const mixed = blendAtmosphere(a, { ...b, grade: { ...b.grade, gamma: 2, gain: 0.5 } }, 0.5)
  expect(mixed.grade).toMatchObject({ gamma: 1.5, gain: 0.75, temperature: 0.16 })
  expect(mixed.meter).toBe(87000)
  expect(mixed.sun?.kelvin).toBe(4600)
  expect(mixed.fog.density).toBe(0.012)
  expect(gradeOf(lookPresets.cool, mixed)).toEqual({ ...mixed.grade, temperature: -0.32 })
  const disabled = lookSettings('modern', {
    filters: [{ id: 'off', name: 'grade', on: false, settings: { gain: 2 } }],
  })
  expect(gradeOf(disabled, mixed)).toEqual({ sharpness: 0 })
})
test('RST-114 filters, mood grades and the five packed vectors', () => {
  expect(grades).toEqual({
    natural: {},
    vivid: { vibrance: 0.36, contrast: 0.12, brilliance: 0.28 },
    warm: { temperature: 0.32, tint: 0.06 },
    cool: { temperature: -0.32 },
    dramatic: { contrast: 0.36, shadows: -0.28, highlights: -0.2 },
    noir: { saturation: -1, contrast: 0.32 },
  })
  expect(atmospherePresets.dusk!.grade).toEqual({ ...grades.warm, exposure: -0.45, brilliance: 0.38, vibrance: 0.24 })
  expect(atmospherePresets.rain!.grade).toEqual({
    ...grades.dramatic,
    exposure: -0.6,
    saturation: -0.34,
    temperature: -0.3,
  })
  const data = gradeData3D({})
  expect(data).toEqual(new Float32Array([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0.24, 0]))
  expect(gradeData3D({ vignette: 0.5, grain: 1 }, { lessMotion: true }, data)).toBe(data)
  expect(Array.from(data.slice(14, 16))).toEqual([0.5, 0])
})
