import { expect, test } from 'bun:test'
import { z } from 'zod'
import { lookPresets, qualityPresets } from '../../../src/look/appearance-settings.ts'
import { lookNotes, passNotes3D, traceTable } from '../../../src/look/notes.ts'
import { passes as passSchema } from '../../../src/appearance/passes.ts'
import { look as lookKind } from '../../../src/appearance/schema.ts'

test('froxel fog replaces screen shafts with a single skipped trace row', () => {
  for (const lighting of ['physical', 'retro', 'painted']) {
    const look = { ...lookPresets.modern, lighting }
    const passes = { ...qualityPresets.high, lightShafts: 'screen' as const, volumetricFog: 'froxel' as const }
    expect(passNotes3D(look, passes).omitted.lightShafts).toEqual({ node: 'light-shafts', reason: 'froxel' })
    expect(passNotes3D(look, { ...passes, lightShafts: 'off' }).omitted.lightShafts).toBeUndefined()
    expect(passNotes3D(look, { ...passes, fogModel: 'distance' }).omitted.lightShafts).toBeUndefined()
  }
})

test('planar reflections are available to every engine lighting model', () => {
  for (const lighting of ['retro', 'painted', 'physical'] as const) {
    const notes = passNotes3D(
      { ...lookPresets.modern, lighting },
      { ...qualityPresets.high, reflections: 'planar', views: 1 },
    )
    expect(notes.unread).not.toContain('reflections')
    expect(notes.omitted.reflections).toBeUndefined()
  }
})

function checkRows(keys: Iterable<string>) {
  for (const key of keys) {
    for (const lighting of ['plain', 'engine'] as const) {
      if (!Object.hasOwn(traceTable, key) || !Object.hasOwn(traceTable[key as keyof typeof traceTable], lighting))
        throw Error('Missing trace row for ' + key + ' under ' + lighting)
    }
  }
}

test('every pass and optional look field has a rule under each column', () => {
  for (const level of Object.values(passSchema.unwrap().shape)) checkRows(Object.keys(level.unwrap().shape))
  const schema = lookKind.schema
  if (!(schema instanceof z.ZodPreprocess) || !(schema.out instanceof z.ZodObject))
    throw Error('Expected an open look object')
  const shape: z.ZodRawShape = schema.out.shape
  checkRows(Object.keys(shape).filter((key) => z.safeParse(shape[key]!, undefined).success))
})

test('a new pass without a row names the uncovered key and column', () => {
  const planted = passSchema.unwrap().shape.low.unwrap().extend({ unlistedPass: z.boolean() })
  expect(() => checkRows(Object.keys(planted.shape))).toThrow('Missing trace row for unlistedPass under plain')
})

const contactShadows = {
  node: 'contact-shadows',
  reason: 'Contact shadows need the film sun term.',
}
const antiAliasing = {
  node: 'temporal-aa',
  input: 'velocity',
  reason: 'Temporal anti-aliasing needs the film velocity target.',
}

const screenUnread = (occlusion: string) => [
  'shadowCascades',
  'shadowReach',
  'shadowSize',
  'shadowTaps',
  ...(occlusion === 'off' ? ['specularOcclusion'] : []),
  'antiAliasing',
  'hdr',
  'caustics',
  'waves',
  'exposure',
  'minimumScale',
  'toneMap',
  'resolutionScale',
]

test('each preset and tier keeps its ordered trace, with lights read by retro', () => {
  const retroOmitted = {
    low: { contactShadows },
    medium: { contactShadows },
    high: { contactShadows },
    ultra: { contactShadows },
  }
  const physicalUnread = {
    low: ['caustics', 'waves', 'specularOcclusion'],
    medium: ['specularOcclusion'],
    high: [],
    ultra: [],
  }
  for (const preset of Object.values(lookPresets)) {
    for (const level of ['low', 'medium', 'high', 'ultra'] as const) {
      const passes = preset.passes[level]
      const retro = preset.lighting === 'retro'
      const unread = retro ? screenUnread(passes.ambientOcclusion) : physicalUnread[level]
      expect(passNotes3D(preset, passes)).toEqual({ unread, omitted: retro ? retroOmitted[level] : {} })
      expect(passNotes3D(preset, passes, qualityPresets[level])).toEqual({
        unread,
        omitted: retro && passes.contactShadows ? { contactShadows } : {},
      })
    }
  }
})

test('all shading modes read enabled sun upgrades while plain reports them unused', () => {
  const passes = { ...qualityPresets.high, staticSunShadow: true, softShadows: true, capsuleShadows: 8 }
  for (const lighting of ['retro', 'physical', 'painted', 'custom', 'plain']) {
    const { unread } = passNotes3D({ ...lookPresets.modern, lighting }, passes)
    for (const name of ['staticSunShadow', 'softShadows', 'capsuleShadows'] as const)
      expect(unread.includes(name), lighting + '/' + name).toBe(lighting === 'plain')
  }
})

test('a soft fitted map reads the requested blocker tap count', () => {
  const passes = { ...qualityPresets.high, sunShadow: 'map' as const, softShadows: true }
  for (const preset of [lookPresets.modern, lookPresets.vintage])
    expect(passNotes3D(preset, passes).unread).not.toContain('shadowTaps')
})

test('all engine modes read the coefficient count across global light settings', () => {
  for (const lighting of ['retro', 'painted', 'physical'] as const) {
    const preset = { ...lookPresets.vintage, lighting }
    for (const globalLight of ['baked', 'probes', 'screen'] as const) {
      const notes = passNotes3D(preset, { ...preset.passes.ultra, globalLight })
      expect(notes.unread).not.toContain('lightFieldCoefficients')
    }
  }
})

test('atmosphere, global light, culling, particle and grass overrides are read in every shading mode', () => {
  for (const lighting of ['retro', 'painted', 'physical'] as const) {
    const preset = lighting === 'physical' ? lookPresets.modern : lookPresets.vintage
    const look = { ...preset, lighting }
    const settings = {
      sky: 'scattering',
      skyCubeSize: 128,
      fogModel: 'height',
      fogVolumes: 8,
      volumetricFog: 'froxel',
      clouds: 'volume',
      globalLight: 'screen',
      gpuCulling: true,
      lightCookies: true,
      gpuParticles: 4096,
      grassBlades: 2000,
    } as const
    const { unread, omitted } = passNotes3D(look, { ...preset.passes.ultra, ...settings })
    for (const setting of Object.keys(settings)) {
      expect(unread).not.toContain(setting)
      expect(omitted).not.toHaveProperty(setting)
    }
  }
})

test('only changed retro omissions reach the stage and authored notes name each missing input', () => {
  const look = { ...lookPresets.vintage, jitter: true, splatSky: 0, toneMap: 'ACES' as const }
  const low = {
    lights: 2,
    pixelRatio: 1,
    ambientOcclusion: 'half',
    contactShadows: 16,
    antiAliasing: 'temporal',
    refraction: true,
  } as const
  expect(passNotes3D(look, { ...look.passes.low, ...low, antiAliasing: 'temporal' }).omitted).toEqual({
    contactShadows,
    antiAliasing,
  })
  expect(lookNotes({ ...look, passes: { low } })).toEqual([
    'jitter is unread.',
    'toneMap is unread.',
    'passes.low.contactShadows: omitted contact-shadows. ' + contactShadows.reason,
    'passes.low.antiAliasing: omitted temporal-aa. Temporal anti-aliasing needs the film velocity target.',
    'passes.low.antiAliasing is unread.',
  ])
  expect(passNotes3D(look, look.passes.low).unread).not.toContain('splatSky')
  const changed = { ...qualityPresets.medium, ambientOcclusion: 'half' as const }
  expect(passNotes3D(look, changed, qualityPresets.medium).omitted).toEqual({})
})

test('physical notes keep conditional settings in order and report the missing bloom input', () => {
  const look = {
    ...lookPresets.modern,
    edges: true,
    ditherFades: false,
    vertexSnap: 120,
    affineWarp: 0.75,
    jitter: true,
  }
  const low = { exposure: 'bloom-histogram' as const, resolutionScale: 0.75 }
  expect(passNotes3D(look, { ...qualityPresets.low, ...low })).toEqual({
    unread: ['caustics', 'waves', 'specularOcclusion'],
    omitted: { exposure: { node: 'histogram', input: 'bloom-down-1' } },
  })
  expect(lookNotes({ ...look, passes: { low } })).toEqual([
    'passes.low.exposure: omitted histogram (missing input "bloom-down-1").',
  ])
})

test('a fixed grid marks each scale once, including for plain and custom lighting', () => {
  for (const lighting of ['plain', 'custom', 'physical', 'retro']) {
    const look = { ...lookPresets.modern, lighting, gridLines: 90 }
    for (const resolutionScale of ['dynamic', 0.75] as const) {
      const passes = { ...qualityPresets.low, resolutionScale }
      const scales = passNotes3D(look, passes).unread.filter((key) => key.endsWith('Scale'))
      expect(scales).toEqual(['resolutionScale', 'minimumScale'])
    }
  }
})

test('screen preserves supplied pass order for every engine shading mode', () => {
  const settings = { ...lookPresets.modern, jitter: true, splatSky: 0.5 }
  const reversed = Object.fromEntries(Object.entries(qualityPresets.high).toReversed())
  const mixed = { ...reversed, ...qualityPresets.high }
  for (const lighting of ['retro', 'physical', 'painted', 'custom']) {
    const notes = passNotes3D({ ...settings, lighting }, { ...mixed, post: 'screen' })
    expect(notes.unread).toEqual(['minimumScale', 'exposure', 'hdr', 'antiAliasing', 'jitter', 'toneMap'])
    expect(passNotes3D({ ...settings, lighting }, mixed)).toEqual({ unread: [], omitted: {} })
  }
  expect(passNotes3D({ ...settings, lighting: 'plain' }, mixed)).toEqual({
    unread: [
      'gpuCulling',
      'detailLevels',
      'lightCookies',
      'areaLights',
      'gpuParticles',
      'grassBlades',
      'staticSunShadow',
      'softShadows',
      'capsuleShadows',
      'lightShafts',
      'materialPasses',
      'materialLobes',
      'decals',
      'fogVolumes',
      'motionBlur',
      'reflections',
      'lightmapFilter',
      'specularAntiAliasing',
      'clouds',
      'globalLight',
      'sky',
    ],
    omitted: {},
  })
})

test('contact steps are discrete and independent of ambient occlusion', () => {
  for (const steps of [0, 4, 8, 16] as const) {
    const passes = passSchema.parse({ low: { contactShadows: steps } }).low
    expect(passes.contactShadows).toBe(steps)
    expect(passes.ambientOcclusion).toBe('off')
    expect(passNotes3D(lookPresets.modern, { ...qualityPresets.low, contactShadows: steps }).unread).not.toContain(
      'contactShadows',
    )
  }
  for (const steps of [-1, 1, 4.5, 32])
    expect(passSchema.safeParse({ low: { contactShadows: steps } }).success).toBe(false)
})

test('the post destination determines the film inputs under every shading mode', () => {
  for (const lighting of ['retro', 'painted', 'physical']) {
    const look = { ...lookPresets.modern, lighting, jitter: true }
    for (const post of ['film', 'screen'] as const) {
      const notes = passNotes3D(look, { ...qualityPresets.high, post })
      for (const key of ['hdr', 'exposure', 'toneMap', 'jitter', 'minimumScale'])
        expect(notes.unread.includes(key), lighting + '/' + post + '/' + key).toBe(post === 'screen')
      for (const key of ['post', 'sunShadow', 'fogModel']) expect(notes.unread).not.toContain(key)
      expect(notes.omitted.contactShadows).toEqual(post === 'screen' ? contactShadows : undefined)
      expect(notes.omitted.antiAliasing).toEqual(post === 'screen' ? antiAliasing : undefined)
    }
  }
})

test('plain lighting reads focus while motion blur remains engine only', () => {
  const look = { ...lookPresets.modern, lighting: 'plain' }
  const passes = { ...qualityPresets.high, motionBlur: 'photo' as const, depthOfField: 'photo' as const }
  const notes = passNotes3D(look, passes)
  expect(notes.unread).toContain('motionBlur')
  expect(notes.unread).not.toContain('depthOfField')
  expect(notes.unread).not.toContain('upscale')
  expect(notes.omitted).not.toHaveProperty('focus')
})
