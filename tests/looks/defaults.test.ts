import { expect, test } from 'bun:test'
import { contentValue, writeContent } from '@automataframework/core'
import { lookFiles } from '../../scripts/looks/unread-audit.ts'
import { look } from '../../packages/3d/src/appearance/schema.ts'
import type { LookSettings } from '../../packages/3d/src/appearance/types.ts'
import { passes, qualityPresets } from '../../packages/3d/src/appearance/passes.ts'
import { files } from '../../packages/3d/src/look-presets/files.ts'
import { lookFeatures } from '../../packages/3d/src/look-engine/features/features.ts'

const levels = ['low', 'medium', 'high', 'ultra'] as const

test('every authored look retains the features resolved before shading defaults', () => {
  const repository = lookFiles()
  expect(repository.length).toBeGreaterThanOrEqual(14)
  for (const { path, raw } of repository) {
    const current = contentValue(look, raw)
    // Before U2a the four retro files only specified bloom and, in the gallery, a per-tier pixel ratio.
    const authored =
      raw.lighting === 'retro'
        ? Object.fromEntries(
            levels.map((level) => [
              level,
              {
                post: 'screen',
                fogModel: 'distance',
                sunShadow: 'map',
                localShadows: 0,
                refraction: false,
                bloom: path.endsWith('troupe/public/content/vintage.json') ? 0 : 1,
                ...(raw.passes[level].pixelRatio && { pixelRatio: raw.passes[level].pixelRatio }),
              },
            ]),
          )
        : raw.passes
    const previous = passes.parse(authored) as LookSettings['passes']
    for (const level of levels)
      expect(lookFeatures(current, current.passes[level]), path + '/' + level).toEqual(
        lookFeatures(current, previous[level]),
      )
  }
})

test('lighting supplies defaults independently of the preset and preserves explicit fields', () => {
  for (const lighting of ['retro', 'painted']) {
    const raw = { ...files.modern, lighting }
    const resolved = look.schema.parse(raw)
    expect(writeContent(look, raw)).toBe(writeContent(look, resolved))
    for (const level of levels) {
      expect<unknown>(resolved.passes[level]).toEqual({ ...qualityPresets[level], ...files.vintage.passes[level] })
      expect(resolved.passes[level]).toMatchObject({
        hdr: false,
        antiAliasing: 'off',
        exposure: 'off',
        caustics: false,
        refraction: false,
        localShadows: 0,
        contactShadows: 0,
        specularOcclusion: false,
        clusteredLights: false,
        waves: 0,
      })
    }
    const explicit = { hdr: true, bloom: 0, antiAliasing: 'fast', localShadows: 3 } as const
    expect(look.schema.parse({ ...raw, passes: { medium: explicit } }).passes.medium).toEqual({
      ...resolved.passes.medium,
      ...explicit,
    })
    const custom = look.schema.parse({ ...raw, passes: { low: { bloom: 0 }, medium: explicit } })
    expect(contentValue(look, JSON.parse(writeContent(look, custom)))).toEqual(custom)
    for (const invalid of [null, [], { high: null }, { other: {} }])
      expect(look.schema.safeParse({ ...raw, passes: invalid }).success).toBe(false)
  }
  expect(look.schema.parse({ ...files.modern, preset: 'vintage' }).passes).toEqual(qualityPresets)
  const legacy = { ...files.modern, preset: 'vintage', mood: 'day' }
  Reflect.deleteProperty(legacy, 'atmosphere')
  expect(contentValue(look, legacy).passes).toEqual(qualityPresets)
  expect(contentValue(look, { ...legacy, vertexLight: 'painted' }).atmosphere).toBe('vintage-day')
})

const migrate = (vertexLight: string) => contentValue(look, { ...files.vintage, vertexLight })

test('format 1 upgrades the four old vertex choices and rejects misspellings', () => {
  expect(migrate('off')).toEqual(contentValue(look, files.vintage))
  expect(migrate('painted').lighting).toBe('painted')
  for (const mode of ['both', 'lamps']) {
    const result = migrate(mode)
    expect(result).not.toHaveProperty('vertexLight')
    expect(result.lighting).toBe(mode === 'both' ? 'painted' : 'retro')
    expect(result.painted).toEqual({
      base: [0.16, 0.16, 0.17],
      shadow: [0.46, 0.54, 0.68],
      lampGain: 1.6,
      lampFalloff: 2.5,
      vertexLamps: true,
    })
  }
  expect(() => migrate('typo')).toThrow()
})

for (const [lighting, post] of [
  ['retro', 'film'],
  ['painted', 'film'],
  ['physical', 'screen'],
] as const)
  test(lighting + ' saves and reloads ' + post + ' independently of shading', () => {
    const base = lighting === 'physical' ? files.modern : files.vintage
    const choice = contentValue(look, { ...base, lighting, passes: { medium: { post } } })
    expect(lookFeatures(choice, choice.passes.medium).encode).toBe(post === 'film' ? 'linear' : 'display')
    expect(contentValue(look, JSON.parse(writeContent(look, choice)))).toEqual(choice)
    const medium = {
      post,
      hdr: true,
      fogModel: 'height',
      sunShadow: 'off',
      antiAliasing: 'temporal',
      contactShadows: 4,
    }
    const parsed = contentValue(look, { ...base, lighting, passes: { medium } })
    expect(parsed.passes.medium).toMatchObject(medium)
    const saved = contentValue(look, JSON.parse(writeContent(look, parsed)))
    expect(saved).toEqual(parsed)
    expect(lookFeatures(saved, saved.passes.medium)).toMatchObject({
      shading: lighting,
      post,
      encode: post === 'film' ? 'linear' : 'display',
      fog: 'height',
      sunShadow: 'off',
      antiAliasing: post === 'film' ? 'temporal' : 'off',
      contactShadows: post === 'film' ? 4 : 0,
    })
  })

for (const lighting of ['retro', 'painted', 'physical'] as const)
  test(lighting + ' keeps gradient defaults and round-trips its atmosphere overrides', () => {
    const base = lighting === 'physical' ? files.modern : files.vintage
    const preset = contentValue(look, { ...base, lighting })
    for (const tier of Object.values(preset.passes)) expect(tier.sky).toBe('gradient')
    const high =
      lighting === 'physical'
        ? { fogModel: 'distance' }
        : { sky: 'scattering', fogModel: 'height', volumetricFog: 'froxel', clouds: 'volume' }
    const selected = contentValue(look, { ...base, lighting, passes: { ...preset.passes, high } })
    const saved = contentValue(look, JSON.parse(writeContent(look, selected)))
    expect(saved.passes.high).toMatchObject(high)
    expect(lookFeatures(saved, saved.passes.high).fog).toBe(lighting === 'physical' ? 'distance' : 'froxel')
  })

test('grid controls stay optional and override the pixel filter independently after reload', () => {
  for (const file of [files.vintage, files.modern]) {
    const initial = contentValue(look, file)
    expect(initial).not.toHaveProperty('vertexSnap')
    expect(initial).not.toHaveProperty('affineWarp')
  }
  const filters = [{ id: 'grid', name: 'pixel', on: true, settings: { fit: 'nearest', snap: true, warp: 0.25 } }]
  const controls = { vertexSnap: 120, affineWarp: 0.75, ditherFades: true, gridLines: 240 }
  const saved = writeContent(look, { ...files.modern, filters, ...controls })
  const loaded = contentValue(look, JSON.parse(saved))
  expect(loaded).toMatchObject(controls)
  expect(lookFeatures(loaded, loaded.passes.medium)).toMatchObject({
    shading: 'physical',
    vertexSnap: 120,
    affineWarp: 0.75,
    ditherFades: true,
    pixelGrid: 240,
  })
  for (const change of [{ vertexSnap: 0 }, { affineWarp: 0 }]) {
    const custom = contentValue(look, { ...files.modern, filters, ...change })
    expect(lookFeatures(custom, custom.passes.medium)).toMatchObject({ vertexSnap: 1, affineWarp: 0.25, ...change })
  }
  for (const invalid of [{ vertexSnap: -1 }, { vertexSnap: 1.5 }, { affineWarp: -0.1 }, { affineWarp: 1.1 }])
    expect(look.schema.safeParse({ ...files.modern, ...invalid }).success).toBe(false)
})

for (const lighting of ['retro', 'painted', 'physical'] as const)
  test(lighting + ' saves the shadow source, local shadow count and refraction', () => {
    const base = lighting === 'physical' ? files.modern : files.vintage
    const sunShadow = lighting === 'physical' ? 'map' : 'cascades'
    const medium = { sunShadow, localShadows: 2, refraction: true, caustics: true, waves: 4 }
    const lookFile = contentValue(look, { ...base, lighting, passes: { medium } })
    const saved = contentValue(look, JSON.parse(writeContent(look, lookFile)))
    expect(saved.passes.medium).toMatchObject(medium)
    expect(lookFeatures(saved, saved.passes.medium)).toMatchObject({ sunShadow, localShadows: 2, water: true })
  })
