import { expect, test } from 'bun:test'
import {
  lookSettings3D,
  lookPresets3D,
  gradeData3D,
  filters3D,
  moodGrades3D,
  type LookChanges3D,
} from '../../../src/index.ts'
test('RST-112 frozen presets validate every change before switching lighting', () => {
  for (const name of ['vintage', 'modern'] as const) {
    expect(lookSettings3D(name)).toEqual(lookPresets3D[name])
    expect(Object.isFrozen(lookPresets3D[name])).toBe(true)
    expect(Object.isFrozen(lookPresets3D[name].grade)).toBe(true)
  }
  const night = lookSettings3D('vintage', {
    mood: 'night',
    grade: { grain: 1 },
    lessMotion: true,
    textures: 'palette',
    textureFilter: 'nearest',
    filter: 'warm',
  })
  expect(lookSettings3D(night, { lighting: 'physical' })).toEqual({
    ...lookPresets3D.modern,
    mood: 'night',
    grade: { grain: 1 },
    lessMotion: true,
    textures: 'palette',
    textureFilter: 'nearest',
    filter: 'warm',
  })
  for (const [key, value] of Object.entries({
    shadowCascades: 2,
    mood: 'late',
    filter: 'constructor',
    textureFilter: 'auto',
    textures: 'raw',
    lessMotion: 1,
    edges: 1,
  })) {
    expect(() => lookSettings3D('vintage', { [key]: value } as LookChanges3D)).toThrow(key)
  }
  for (const change of [
    { hybridScreen: true },
    { resolutionScale: 0.4 },
    { resolutionScale: Infinity },
    { shadowCascades: 5 },
    { toneMap: 'agx' },
  ]) {
    expect(() => lookSettings3D('modern', change as LookChanges3D)).toThrow(Object.keys(change)[0]!)
  }
  for (const [name, value] of Object.entries({
    gamma: 0.009,
    tint: 2,
    gain: NaN,
    grain: -1,
    lift: Infinity,
    unknown: 1,
  })) {
    expect(() => lookSettings3D('modern', { grade: { [name]: value } })).toThrow(name)
  }
})
test('RST-114 filters, mood grades and the five packed vectors', () => {
  expect(filters3D).toEqual({
    natural: {},
    vivid: { vibrance: 0.36, contrast: 0.12, brilliance: 0.28 },
    warm: { temperature: 0.32, tint: 0.06 },
    cool: { temperature: -0.32 },
    dramatic: { contrast: 0.36, shadows: -0.28, highlights: -0.2 },
    noir: { saturation: -1, contrast: 0.32 },
  })
  expect(moodGrades3D).toEqual({
    day: { filter: 'natural', grade: {} },
    dusk: { filter: 'warm', grade: { exposure: -0.45, brilliance: 0.38, vibrance: 0.24 } },
    night: { filter: 'cool', grade: { exposure: -1.9, temperature: -0.72, contrast: 0.16 } },
    rain: { filter: 'dramatic', grade: { exposure: -0.6, saturation: -0.34, temperature: -0.3 } },
    fog: { filter: 'natural', grade: { brilliance: 0.5, saturation: -0.45 } },
  })
  const data = gradeData3D({})
  expect(data).toEqual(new Float32Array([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0.24, 0]))
  expect(gradeData3D({ vignette: 0.5, grain: 1 }, { lessMotion: true }, data)).toBe(data)
  expect(Array.from(data.slice(14, 16))).toEqual([0.5, 0])
})
