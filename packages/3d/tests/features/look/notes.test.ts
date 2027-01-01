import { expect, test } from 'bun:test'
import { z } from 'zod'
import { lookPresets, qualityPresets } from '../../../src/look/appearance-settings.ts'
import { lookNotes, passNotes3D, traceTable } from '../../../src/look/notes.ts'
import { passes as passSchema } from '../../../src/appearance/passes.ts'
import { look as lookKind } from '../../../src/appearance/schema.ts'

function checkRows(keys: Iterable<string>) {
  for (const key of keys) {
    for (const lighting of ['plain', 'retro', 'physical'] as const) {
      if (!Object.hasOwn(traceTable, key) || !Object.hasOwn(traceTable[key as keyof typeof traceTable], lighting))
        throw Error('Missing trace row for ' + key + ' under ' + lighting)
    }
  }
}

test('every pass and optional look field has a rule under each lighting model', () => {
  for (const level of Object.values(passSchema.unwrap().shape)) checkRows(Object.keys(level.unwrap().shape))
  const schema = lookKind.schema
  if (!(schema instanceof z.ZodPreprocess) || !(schema.out instanceof z.ZodObject))
    throw Error('Expected an open look object')
  const shape: z.ZodRawShape = schema.out.shape
  checkRows(Object.keys(shape).filter((key) => z.safeParse(shape[key]!, undefined).success))
})

test('a new pass without a row names the uncovered key and lighting model', () => {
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

test('each preset and tier keeps its ordered trace, with lights read by retro', () => {
  const retroUnread = [
    'shadowCascades',
    'shadowReach',
    'shadowSize',
    'shadowTaps',
    'clusteredLights',
    'lightFieldCoefficients',
    'specularOcclusion',
    'antiAliasing',
    'hdr',
    'caustics',
    'waves',
    'exposure',
    'minimumScale',
    'toneMap',
    'resolutionScale',
  ]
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
      const unread = retro ? retroUnread : physicalUnread[level]
      expect(passNotes3D(preset, passes)).toEqual({ unread, omitted: retro ? retroOmitted[level] : {} })
      expect(passNotes3D(preset, passes, qualityPresets[level])).toEqual({
        unread,
        omitted: retro && passes.contactShadows ? { contactShadows } : {},
      })
    }
  }
})

test('both lit families read sun upgrades while plain reports them unused', () => {
  for (const name of ['staticSunShadow', 'softShadows', 'capsuleShadows'] as const)
    expect(traceTable[name]).toEqual({ plain: 'unread', physical: 'read', retro: 'read' })
})

test('a soft fitted map reads the requested blocker tap count', () => {
  const passes = { ...qualityPresets.high, sunShadow: 'map' as const, softShadows: true }
  for (const preset of [lookPresets.modern, lookPresets.vintage])
    expect(passNotes3D(preset, passes).unread).not.toContain('shadowTaps')
})

test('atmosphere overrides are read in every shading mode', () => {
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
    } as const
    const { unread, omitted } = passNotes3D(look, { ...preset.passes.high, ...settings })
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
    'splatSky is unread.',
    'toneMap is unread.',
    'passes.low.contactShadows: omitted contact-shadows. ' + contactShadows.reason,
    'passes.low.antiAliasing: omitted temporal-aa. Temporal anti-aliasing needs the film velocity target.',
    'passes.low.antiAliasing is unread.',
  ])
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

test('retro keeps supplied pass order, while plain and custom lighting accept the same mix', () => {
  const settings = { ...lookPresets.modern, jitter: true, splatSky: 0.5 }
  const reversed = Object.fromEntries(Object.entries(qualityPresets.high).toReversed())
  const mixed = { ...reversed, ...qualityPresets.high }
  const retro = passNotes3D({ ...settings, lighting: 'retro' }, { ...mixed, post: 'screen' })
  expect(retro.unread.slice(0, 4)).toEqual(['minimumScale', 'exposure', 'hdr', 'antiAliasing'])
  expect(retro.unread.slice(-3)).toEqual(['jitter', 'splatSky', 'toneMap'])
  for (const lighting of ['plain', 'custom'])
    expect(passNotes3D({ ...settings, lighting }, mixed)).toEqual({
      unread: [
        'detailLevels',
        'staticSunShadow',
        'softShadows',
        'capsuleShadows',
        'fogVolumes',
        'lightmapFilter',
        'specularAntiAliasing',
        'clouds',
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
