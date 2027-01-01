import { expect, test } from 'bun:test'
import { modern, vintage, vintageHighPixel, vintageLowPixel, createLook } from '../src/look.ts'
import { passes } from '../src/appearance/passes.ts'
import { passNotes3D } from '../src/look/notes.ts'
import { forwardChoice } from '../src/render-graph/stages/lighting/lighting.ts'
import { scene } from '../src/shaders/forward/programs.ts'

test('only medium and higher quality accept specular anti-aliasing and every preset opts out', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    for (const look of [modern, vintage, vintageLowPixel, vintageHighPixel])
      expect(look.passes[tier].specularAntiAliasing).toBe(false)
    const parse = (specularAntiAliasing: unknown) => passes.safeParse({ [tier]: { specularAntiAliasing } }).success
    expect(parse(false)).toBe(true)
    expect(parse(true)).toBe(tier !== 'low')
    expect(parse(1)).toBe(false)
  }
})

test('old high-quality occlusion stays independent of the new bent cone and shadows use neither', () => {
  const high = modern.passes.high
  expect(forwardChoice(high, scene).features).toContain('OCCLUSION')
  expect(forwardChoice(high, scene).features).not.toContain('BENT_OCCLUSION')
  const active = { ...high, specularAntiAliasing: true }
  expect(forwardChoice(active, scene).features).toContain('BENT_OCCLUSION')
  expect(forwardChoice(active, scene, true).features).toEqual(['PHYSICAL', 'DEPTH_ONLY'])
  const alone = forwardChoice({ ...active, specularOcclusion: false }, scene).features
  expect(alone).toContain('SPECULAR_AA')
  expect(alone).not.toContain('BENT_OCCLUSION')
  expect(alone).not.toContain('OCCLUSION')
})

test('both devices keep bent occlusion without a screen-space ambient occlusion pass', () => {
  for (const look of [modern, vintage, { ...vintage, lighting: 'painted' }]) {
    const requested = { ...look.passes.medium, specularAntiAliasing: true, specularOcclusion: true }
    for (const api of ['webgpu', 'webgl2'] as const) {
      const fitted = createLook(look).fit(
        {
          api,
          name: api,
          features: new Set(),
          limits: { maxTextureSize: 8192, maxColourTargets: 8, storageBuffers: 0 },
        },
        requested,
      ).passes
      expect(fitted).toMatchObject({ specularAntiAliasing: true, specularOcclusion: true, ambientOcclusion: 'off' })
      expect(passNotes3D(look, fitted).unread).not.toContain('specularOcclusion')
    }
  }
})
