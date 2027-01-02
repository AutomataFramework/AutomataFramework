import { expect, test } from 'bun:test'
import type { GpuInfo } from '../packages/core/src/render.ts'
import { shaftPass } from '../packages/3d/src/shafts/node.ts'
import { passes, qualityPresets } from '../packages/3d/src/appearance/passes.ts'
import { selectLook3D } from '../packages/3d/src/stage/pipeline-select/select.ts'
import { frameNotes, passNotes3D, traceTable } from '../packages/3d/src/look/notes.ts'
import { plainLook } from '../packages/3d/src/look-definition/definition.ts'
import { createLook, modern, vintage, vintageHighPixel, vintageLowPixel } from '../packages/3d/src/look.ts'

const webgpu: GpuInfo = {
  api: 'webgpu',
  name: 'WebGPU',
  limits: { maxTextureSize: 8192, maxColourTargets: 8, storageBuffers: 8 },
  features: new Set(['float32-filterable', 'indirect-first-instance', 'rg11b10ufloat-renderable']),
}
const webgl2: GpuInfo = {
  api: 'webgl2',
  name: 'WebGL2',
  limits: { ...webgpu.limits, storageBuffers: 0 },
  features: new Set(),
}

test('light shafts are opt-in from Medium and only Ultra doubles the march', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const schema = passes.unwrap().shape[tier]
    const view = { lights: new Float32Array(84), film: new Float32Array(), tier }
    const preset = qualityPresets[tier]
    expect(schema.parse({}).lightShafts).toBe('off')
    for (const settings of [preset, modern.passes[tier], vintage.passes[tier]]) {
      expect(settings.lightShafts).toBe('off')
      expect(shaftPass(settings, view)).toBeUndefined()
    }
    expect(schema.safeParse({ lightShafts: 'screen' }).success).toBe(tier !== 'low')
    if (tier === 'low') continue
    const enabled = { ...preset, lightShafts: 'screen' as const }
    expect(shaftPass(enabled, view)?.choice?.parameters?.steps).toBe(tier === 'ultra' ? 32 : 16)
    expect(shaftPass({ ...enabled, volumetricFog: 'froxel' }, view)).toBeUndefined()
    expect(shaftPass({ ...enabled, sunShadow: 'off' }, view)).toBeUndefined()
  }
})

test('rectangle lights default off, respect tier caps and need nine spare texture units', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const schema = passes.unwrap().shape[tier]
    const areaLights = { low: 0, medium: 0, high: 2, ultra: 8 }[tier]
    expect(schema.parse({}).areaLights).toBe(0)
    expect(qualityPresets[tier].areaLights).toBe(0)
    expect(schema.safeParse({ areaLights }).success).toBe(true)
    expect(schema.safeParse({ areaLights: areaLights + 1 }).success).toBe(false)
  }
  const plain = passNotes3D({ ...modern, lighting: 'plain' }, { ...qualityPresets.high, areaLights: 2 })
  expect(plain.unread).toContain('areaLights')
  expect(plain.omitted.areaLights?.node).toBe('areaLights')
  for (const gpu of [webgpu, webgl2]) {
    const fit = (spareTextureUnits: number) => {
      const limits = { ...gpu.limits, spareTextureUnits }
      return createLook(modern).fit({ ...gpu, limits }, { ...qualityPresets.high, areaLights: 2 })
    }
    expect(fit(9).passes.areaLights).toBe(2)
    expect(fit(8).passes.areaLights).toBe(0)
    expect(fit(8).lowered).toContainEqual(expect.objectContaining({ pass: 'areaLights', from: 2, to: 0 }))
  }
})

test('motion blur requires a floating-point velocity target and keeps the authored tier limit', () => {
  const maximum = { low: 'off', medium: 'off', high: 'photo', ultra: 'always' } as const
  for (const [tier, schema] of Object.entries(passes.unwrap().shape)) {
    expect(schema.parse({}).motionBlur).toBe('off')
    expect(schema.safeParse({ motionBlur: maximum[tier as keyof typeof maximum] }).success).toBe(true)
  }
  for (const look of [createLook(modern), createLook(vintage), createLook({ ...vintage, lighting: 'painted' })]) {
    const request = { ...qualityPresets.ultra, motionBlur: 'always' as const }
    expect(look.fit(webgpu, request).passes.motionBlur).toBe('always')
    const result = look.fit(webgl2, request)
    expect(result.passes.motionBlur).toBe('off')
    expect(result.lowered).toContainEqual(expect.objectContaining({ pass: 'motionBlur', from: 'always', to: 'off' }))
  }
})

test('a second view reports its own motion reduction without changing the main view', () => {
  const main = selectLook3D([createLook(modern)], new Map(), 'modern', undefined, webgpu)
  main.setLook3D({ passes: { ...modern.passes, ultra: { ...modern.passes.ultra, motionBlur: 'always' } } })
  main.frame('low', true)
  const second = { ...main, ...main.forView(undefined, 'ultra', []) }
  const notes = (view: typeof main) => frameNotes(view.look3D(), view, view.quality(), false).omitted
  expect(notes(second).motionBlur?.reason).toMatch(/less motion/i)
  expect(notes(main).motionBlur).toBeUndefined()
})

test('spot pictures need Medium and more than eight spare texture units', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const schema = passes.unwrap().shape[tier]
    expect(schema.parse({}).lightCookies).toBe(false)
    expect(qualityPresets[tier].lightCookies).toBe(false)
    expect(schema.safeParse({ lightCookies: true }).success).toBe(tier !== 'low')
  }
  const request = { ...qualityPresets.medium, lightCookies: true }
  for (const look of [createLook(modern), createLook(vintage), createLook({ ...vintage, lighting: 'painted' })]) {
    for (const gpu of [webgpu, webgl2]) {
      expect(look.fit(gpu, request).passes.lightCookies).toBe(true)
      const fit = (spareTextureUnits: number) => {
        const limits = { ...gpu.limits, spareTextureUnits }
        return look.fit({ ...gpu, limits }, request)
      }
      expect(fit(9).passes.lightCookies).toBe(true)
      expect(fit(8).passes.lightCookies).toBe(false)
      expect(fit(8).lowered).toContainEqual(expect.objectContaining({ pass: 'lightCookies', from: true, to: false }))
    }
  }
})

test('GPU culling requires Medium, compute and indirect instance offsets', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const schema = passes.unwrap().shape[tier]
    expect(schema.parse({}).gpuCulling).toBe(false)
    expect(schema.safeParse({ gpuCulling: true }).success).toBe(tier !== 'low')
    expect(qualityPresets[tier].gpuCulling).toBe(false)
  }
  for (const look of [createLook(modern), createLook(vintage), createLook({ ...vintage, lighting: 'painted' })]) {
    const settings = { gpuCulling: true, gpuParticles: 4096, grassBlades: 2000 }
    const requested = { ...qualityPresets.medium, ...settings }
    expect(look.fit(webgpu, requested).passes).toMatchObject(settings)
    for (const gpu of [webgl2, { ...webgl2, features: webgpu.features }, { ...webgpu, features: new Set<string>() }]) {
      const fitted = look.fit(gpu, requested)
      expect(fitted.passes.gpuCulling).toBe(false)
      expect(fitted.passes.grassBlades).toBe(2000)
      expect(fitted.passes.gpuParticles).toBe(gpu.api === 'webgpu' ? 4096 : 0)
      expect(fitted.lowered).toContainEqual(
        expect.objectContaining({
          pass: 'gpuCulling',
          from: true,
          to: false,
          reason: expect.stringContaining('CPU frustum and sector culling with direct draws'),
        }),
      )
    }
  }
})

test('depth of field defaults off and limits continuous focus to ultra', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const schema = passes.unwrap().shape[tier]
    expect(schema.parse({}).depthOfField).toBe('off')
    expect(schema.safeParse({ depthOfField: 'photo' }).success).toBe(tier !== 'low')
    expect(schema.safeParse({ depthOfField: 'always' }).success).toBe(tier === 'ultra')
  }
  const request = { ...qualityPresets.ultra, depthOfField: 'always' as const }
  const look = createLook(modern)
  expect(look.fit(webgpu, request).passes.depthOfField).toBe('always')
  expect(look.fit(webgl2, request).lowered).toContainEqual(
    expect.objectContaining({ pass: 'depthOfField', from: 'always', to: 'off' }),
  )
})

test('screen reflections need float targets, while the other choices remain distinct', () => {
  const capable = { ...webgl2, features: new Set(['EXT_color_buffer_half_float']) }
  for (const look of [createLook(modern), createLook(vintage), createLook({ ...vintage, lighting: 'painted' })]) {
    const request = { ...qualityPresets.high, reflections: 'screen' as const }
    for (const gpu of [webgpu, capable]) expect(look.fit(gpu, request).passes.reflections).toBe('screen')
    const { passes: fitted, lowered } = look.fit(webgl2, request)
    expect(fitted.reflections).toBe('probes')
    expect(lowered).toContainEqual(
      expect.objectContaining({
        pass: 'reflections',
        from: 'screen',
        to: 'probes',
        reason: expect.stringContaining('float targets'),
      }),
    )
    for (const reflections of ['probes', 'planar'] as const)
      for (const gpu of [webgpu, webgl2])
        expect(look.fit(gpu, { ...request, reflections, views: 2 }).passes).toMatchObject({ reflections, views: 2 })
  }
})

test('physical WebGL2 preserves disabled anti-aliasing and only lowers temporal filtering', () => {
  const look = createLook(modern)
  for (const antiAliasing of ['off', 'fast', 'temporal'] as const) {
    const fitted = look.fit(webgl2, { ...qualityPresets.low, antiAliasing })
    expect(fitted.passes.antiAliasing).toBe(antiAliasing === 'temporal' ? 'fast' : antiAliasing)
    expect(fitted.lowered.some(({ pass }) => pass === 'antiAliasing')).toBe(antiAliasing === 'temporal')
  }
})

test('a fitted physical sun map keeps local shadows within the WebGL2 light budget', () => {
  const look = createLook(modern)
  const mapped = { ...qualityPresets.medium, sunShadow: 'map' as const }
  for (const localShadows of [0, 2, 8]) {
    const fitted = look.fit(webgl2, { ...mapped, localShadows })
    expect(fitted.passes.localShadows).toBe(Math.min(localShadows, qualityPresets.low.lights))
    expect(fitted.lowered.some(({ pass }) => pass === 'localShadows')).toBe(localShadows > qualityPresets.low.lights)
  }
})

test('each tier has a trace rule for plain and engine and a fit decision for every pass setting', () => {
  const baseline = [
    'depthOfField',
    'post',
    'fogModel',
    'sunShadow',
    'staticSunShadow',
    'softShadows',
    'capsuleShadows',
    'lightShafts',
    'views',
    'materialLobes',
    'materialPasses',
    'decals',
    'sky',
    'fogVolumes',
    'volumetricFog',
    'clouds',
    'motionBlur',
    'lightCookies',
    'areaLights',
    'globalLight',
    'gpuParticles',
    'reflections',
    'lightmapFilter',
    'detailLevels',
    'grassBlades',
    'gpuCulling',
    'specularAntiAliasing',
    'paletteTable',
    'translucentSplats',
    'shadowCascades',
    'shadowReach',
    'localShadows',
    'shadowSize',
    'shadowTaps',
    'lights',
    'clusteredLights',
    'skyCubeSize',
    'lightFieldCoefficients',
    'ambientOcclusion',
    'contactShadows',
    'specularOcclusion',
    'outlineSeams',
    'bloomKeys',
    'bloom',
    'antiAliasing',
    'hdr',
    'refraction',
    'caustics',
    'waves',
    'exposure',
    'pixelRatio',
    'resolutionScale',
    'upscale',
    'minimumScale',
    'lineScale',
    'lineDistance',
  ] as const
  for (const [tier, schema] of Object.entries(passes.unwrap().shape))
    expect(Object.keys(schema.unwrap().shape).toSorted(), tier).toEqual(baseline.toSorted())
  for (const key of [
    'detailLevels',
    'gpuCulling',
    'lightCookies',
    'areaLights',
    'gpuParticles',
    'grassBlades',
    'lightmapFilter',
    'specularAntiAliasing',
    'materialLobes',
    'materialPasses',
    'motionBlur',
    'reflections',
  ] as const)
    expect(traceTable[key], key).toEqual({ plain: 'unread', engine: 'read' })
  for (const key of baseline) expect(Object.keys(traceTable[key]).toSorted(), key).toEqual(['engine', 'plain'])
})

for (const look of [plainLook(), createLook(vintage), createLook(modern)])
  for (const [tier, requested] of Object.entries(look.start.passes))
    test(look.name + ' ' + tier + ' reports every change when compute is unavailable', () => {
      expect(look.fit(webgpu, requested)).toEqual({ passes: requested, lowered: [] })
      const expected =
        look.lighting === 'physical' ? { ...qualityPresets.low, minimumScale: requested.minimumScale } : requested
      const fitted = look.fit(webgl2, requested)
      expect(fitted.passes).toEqual(expected)
      const keys = Object.keys(requested) as (keyof typeof requested)[]
      const changed = keys.filter((pass) => requested[pass] !== expected[pass])
      expect(fitted.lowered.map(({ pass }) => pass).toSorted()).toEqual(changed.toSorted())
      for (const pass of changed) {
        const change = fitted.lowered.find((entry) => entry.pass === pass)
        expect(change).toMatchObject({
          from: requested[pass],
          to: expected[pass],
          reason: expect.stringContaining('WebGL2'),
        })
      }
    })

for (const [tier, limit] of Object.entries({ low: 0, medium: 8, high: 16, ultra: 32 })) {
  test(tier + ' caps sun shadow upgrades and keeps fitted values on both devices', () => {
    const level = tier as keyof typeof qualityPresets
    const schema = passes.unwrap().shape[level]
    const off = { staticSunShadow: false, softShadows: false, capsuleShadows: 0 }
    expect(schema.parse({})).toMatchObject(off)
    expect(qualityPresets[level]).toMatchObject(off)
    for (const capsuleShadows of [-1, 0.5, limit + 1]) expect(schema.safeParse({ capsuleShadows }).success).toBe(false)
    const softShadows = limit >= 16
    expect(schema.safeParse({ softShadows: true }).success).toBe(softShadows)
    const changes = { staticSunShadow: true, softShadows, capsuleShadows: limit }
    expect(schema.parse(changes)).toMatchObject(changes)
    const requested = { ...qualityPresets[level], ...changes }
    for (const look of [createLook(vintage), createLook(modern)])
      for (const gpu of [webgpu, webgl2]) {
        const fitted = look.fit(gpu, requested).passes
        expect(fitted).toMatchObject(changes)
        if (softShadows) expect(fitted.shadowTaps).toBe(requested.shadowTaps)
      }
  })
}

test('physical lobes are opt-in at High and Ultra on both backends', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const schema = passes.unwrap().shape[tier]
    expect(qualityPresets[tier].materialLobes).toBe(false)
    expect(schema.parse({}).materialLobes).toBe(false)
    const allowed = tier === 'high' || tier === 'ultra'
    expect(schema.safeParse({ materialLobes: true }).success).toBe(allowed)
    const request = { ...qualityPresets[tier], materialLobes: allowed }
    for (const gpu of [webgpu, webgl2]) expect(createLook(modern).fit(gpu, request).passes.materialLobes).toBe(allowed)
  }
})

test('both renderers keep the requested material links for every lighting tier', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const materialPasses = { low: 1, medium: 2, high: 3, ultra: 3 }[tier]
    const requested = { ...qualityPresets[tier], materialPasses }
    for (const look of [createLook(vintage), createLook(modern)])
      for (const gpu of [webgpu, webgl2]) expect(look.fit(gpu, requested).passes.materialPasses).toBe(materialPasses)
  }
})

for (const [tier, ceiling] of Object.entries({ low: 1, medium: 1, high: 2, ultra: 4 })) {
  test(tier + ' leaves second views off and admits the full budget on both backends', () => {
    const schema = passes.unwrap().shape[tier as keyof typeof qualityPresets]
    expect(schema.parse({}).views).toBe(0)
    for (const views of [-1, 0.5, ceiling + 1]) expect(schema.safeParse({ views }).success).toBe(false)
    const { views } = schema.parse({ views: ceiling })
    const requested = { ...qualityPresets[tier as keyof typeof qualityPresets], views }
    for (const look of [plainLook(), createLook(vintage), createLook(modern)])
      for (const gpu of [webgpu, webgl2]) expect(look.fit(gpu, requested).passes.views).toBe(ceiling)
  })
}

for (const tier of ['low', 'medium', 'high', 'ultra'] as const)
  test(tier + ' keeps the gradient and caps the scattering sky', () => {
    const schema = passes.unwrap().shape[tier]
    expect(qualityPresets[tier].volumetricFog).toBe('off')
    expect(schema.parse({}).volumetricFog).toBe('off')
    expect(schema.safeParse({ volumetricFog: 'froxel' }).success).toBe(tier !== 'low')
    expect(qualityPresets[tier].sky).toBe('gradient')
    expect(schema.parse({}).sky).toBe('gradient')
    expect(schema.safeParse({ sky: 'scattering' }).success).toBe(tier !== 'low')
    expect(schema.safeParse({ sky: 'unknown' }).success).toBe(false)
  })

test('both backends keep the requested filter in all lit modes', () => {
  for (const lighting of ['retro', 'painted', 'physical'] as const) {
    const look = createLook({ ...(lighting === 'physical' ? modern : vintage), lighting })
    for (const gpu of [webgpu, webgl2])
      expect(look.fit(gpu, { ...look.start.passes.medium, lightmapFilter: 'bicubic' }).passes.lightmapFilter).toBe(
        'bicubic',
      )
  }
})

test('only missing float targets lower scattering to the gradient', () => {
  const requested = { ...qualityPresets.medium, sky: 'scattering' } as const
  for (const look of [createLook(modern), createLook(vintage)]) {
    for (const extension of ['EXT_color_buffer_float', 'EXT_color_buffer_half_float']) {
      const gpu = { ...webgl2, features: new Set([extension]) }
      expect(look.fit(gpu, requested).passes.sky).toBe('scattering')
    }
    expect(look.fit(webgpu, requested).passes.sky).toBe('scattering')
    const result = look.fit(webgl2, requested)
    expect(result.passes.sky).toBe('gradient')
    expect(result.lowered.filter(({ pass }) => pass === 'sky')).toMatchObject([
      { pass: 'sky', from: 'scattering', to: 'gradient' },
    ])
  }
  expect(traceTable.sky).toEqual({ plain: 'unread', engine: 'read' })
})

test('only compute draws froxels and the fallback preserves the height fog request', () => {
  const requested = { ...qualityPresets.medium, volumetricFog: 'froxel' } as const
  for (const look of [createLook(modern), createLook(vintage)]) {
    expect(look.fit(webgpu, requested).lowered).toEqual([])
    const fitted = look.fit(webgl2, requested)
    expect(fitted.passes.volumetricFog).toBe('froxel')
    expect(fitted.lowered).toContainEqual(
      expect.objectContaining({ pass: 'volumetricFog', from: 'froxel', to: 'analytic' }),
    )
  }
})

for (const tier of ['low', 'medium', 'high', 'ultra'] as const)
  test(tier + ' caps clouds and defaults to off', () => {
    const schema = passes.unwrap().shape[tier]
    expect(qualityPresets[tier].clouds).toBe('off')
    expect(schema.parse({}).clouds).toBe('off')
    expect(schema.safeParse({ clouds: 'layer' }).success).toBe(tier !== 'low')
    expect(schema.safeParse({ clouds: 'volume' }).success).toBe(tier === 'high' || tier === 'ultra')
  })

for (const tier of ['low', 'medium', 'high', 'ultra'] as const)
  test(tier + ' defaults to baked light and limits indirect lighting', () => {
    const schema = passes.unwrap().shape[tier]
    expect(qualityPresets[tier].globalLight).toBe('baked')
    expect(schema.parse({}).globalLight).toBe('baked')
    expect(schema.safeParse({ globalLight: 'probes' }).success).toBe(tier === 'high' || tier === 'ultra')
    expect(schema.safeParse({ globalLight: 'screen' }).success).toBe(tier === 'ultra')
    expect(schema.safeParse({ globalLight: 'off' }).success).toBe(false)
  })

test('screen light needs renderable packed float targets on WebGPU', () => {
  expect(traceTable.globalLight).toEqual({ plain: 'unread', engine: 'read' })
  for (const look of [createLook(modern), createLook(vintage)]) {
    const settings = { globalLight: 'screen', gpuCulling: true, gpuParticles: 4096, grassBlades: 2000 } as const
    const request = { ...qualityPresets.ultra, ...settings }
    expect(look.fit(webgpu, request).passes).toMatchObject(settings)
    const limited = look.fit({ ...webgpu, features: new Set(['float32-filterable']) }, request)
    expect(limited.passes.globalLight).toBe('probes')
    expect(limited.lowered).toContainEqual(
      expect.objectContaining({ pass: 'globalLight', from: 'screen', to: 'probes' }),
    )
    expect(passNotes3D(vintage, limited.passes).unread).not.toContain('lightFieldCoefficients')
    const result = look.fit(webgl2, request)
    expect(result.passes).toMatchObject({
      globalLight: 'probes',
      gpuCulling: false,
      gpuParticles: 0,
      grassBlades: 2000,
    })
    expect(result.lowered.filter((row) => row.pass === 'globalLight')).toMatchObject([{ from: 'screen', to: 'probes' }])
    for (const globalLight of ['baked', 'probes'] as const)
      expect(look.fit(webgl2, { ...request, globalLight }).passes.globalLight).toBe(globalLight)
  }
})

test('cloud shadows reach both lights and only the march needs compute', () => {
  expect(traceTable.clouds).toEqual({ plain: 'unread', engine: 'read' })
  for (const look of [createLook(modern), createLook(vintage)]) {
    const request = { ...qualityPresets.high, clouds: 'volume' } as const
    expect(look.fit(webgpu, request).passes.clouds).toBe('volume')
    expect(look.fit(webgl2, request).lowered.filter((row) => row.pass === 'clouds')).toMatchObject([
      { from: 'volume', to: 'layer' },
    ])
    expect(look.fit(webgl2, { ...request, clouds: 'layer' }).passes.clouds).toBe('layer')
  }
})

test('film needs float targets for HDR but the eight-bit Low presenter stays available', () => {
  const request = { ...qualityPresets.medium, fogModel: 'distance', sunShadow: 'off' } as const
  for (const lighting of ['retro', 'painted'] as const) {
    const look = createLook({ ...vintage, lighting })
    expect(look.fit(webgl2, request)).toEqual({
      passes: { ...request, post: 'screen' },
      lowered: [{ pass: 'post', from: 'film', to: 'screen', reason: expect.stringContaining('floating-point') }],
    })
    for (const extension of ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'])
      expect(look.fit({ ...webgl2, features: new Set([extension]) }, request)).toEqual({ passes: request, lowered: [] })
    expect(look.fit(webgl2, qualityPresets.low).passes.post).toBe('film')
  }
  for (const gpu of [webgpu, webgl2]) {
    expect(createLook(modern).fit(gpu, qualityPresets.low).passes.post).toBe('film')
    expect(createLook(modern).fit(gpu, { ...request, post: 'screen' }).passes).toMatchObject({
      post: 'screen',
      bloom: request.bloom,
      fogModel: 'distance',
      sunShadow: 'off',
    })
  }
})

for (const lighting of ['retro', 'painted', 'physical'] as const)
  test(lighting + ' reports shadow and water controls from the selected passes', () => {
    const look = { ...vintage, lighting }
    const medium = { ...look.passes.medium, localShadows: 2, refraction: true, caustics: true, waves: 4 }
    const controls = ['shadowCascades', 'shadowReach', 'shadowSize', 'shadowTaps']
    const inputs = ['sunShadow', 'localShadows', 'refraction', 'caustics', 'waves']
    for (const sunShadow of ['map', 'off', 'cascades'] as const) {
      const { unread, omitted } = passNotes3D(look, { ...medium, sunShadow })
      for (const key of inputs) {
        expect(unread).not.toContain(key)
        expect(omitted).not.toHaveProperty(key)
      }
      expect(controls.filter((key) => unread.includes(key))).toEqual(sunShadow === 'cascades' ? [] : controls)
    }
    expect(passNotes3D(look, { ...medium, refraction: false }).unread).toEqual(
      expect.arrayContaining(['caustics', 'waves']),
    )
    expect(passNotes3D(look, { ...medium, sunShadow: 'map', shadowCascades: 0 }).unread).not.toContain('shadowCascades')
  })

test('mesh levels are optional on every tier of both renderers', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const schema = passes.unwrap().shape[tier]
    expect(schema.parse({}).detailLevels).toBe(false)
    const { detailLevels } = schema.parse({ detailLevels: true })
    for (const preset of [vintageLowPixel, vintageHighPixel]) expect(preset.passes[tier].detailLevels).toBe(false)
    for (const look of [createLook(modern), createLook(vintage)]) {
      expect(look.start.passes[tier].detailLevels).toBe(false)
      for (const gpu of [webgpu, webgl2])
        expect(look.fit(gpu, { ...qualityPresets[tier], detailLevels }).passes.detailLevels).toBe(true)
    }
  }
})

test('both backends retain the foliage budget for both looks', () => {
  for (const look of [createLook(modern), createLook(vintage)])
    for (const gpu of [webgpu, webgl2])
      expect(look.fit(gpu, { ...qualityPresets.low, grassBlades: 2000 }).passes.grassBlades).toBe(2000)
})

test('particle budgets are opt-in and require compute', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    const ceiling = { low: 0, medium: 4096, high: 16384, ultra: 65536 }[tier]
    const schema = passes.unwrap().shape[tier]
    expect(qualityPresets[tier].gpuParticles).toBe(0)
    expect(schema.parse({}).gpuParticles).toBe(0)
    for (const gpuParticles of [-1, 0.5, ceiling + 1]) expect(schema.safeParse({ gpuParticles }).success).toBe(false)
    const { gpuParticles } = schema.parse({ gpuParticles: ceiling })
    const requested = { ...qualityPresets[tier], gpuParticles }
    for (const look of [plainLook(), createLook(vintage), createLook(modern)]) {
      expect(look.fit(webgpu, requested).passes.gpuParticles).toBe(ceiling)
      const fitted = look.fit(webgl2, requested)
      expect(fitted.passes.gpuParticles).toBe(0)
      if (ceiling)
        expect(fitted.lowered.find((row) => row.pass === 'gpuParticles')).toMatchObject({ from: ceiling, to: 0 })
    }
  }
})

test('plain lighting fits other passes independently of the particle budget', () => {
  const look = plainLook()
  for (const gpuParticles of [0, 128]) {
    const request = { ...qualityPresets.medium, gpuParticles, sky: 'scattering' as const }
    const fitted = look.fit(webgl2, request)
    expect(fitted.passes.sky).toBe('gradient')
    expect(fitted.lowered).toContainEqual(expect.objectContaining({ pass: 'sky', from: 'scattering', to: 'gradient' }))
    expect(look.fit(webgpu, request)).toEqual({ passes: request, lowered: [] })
  }
})
