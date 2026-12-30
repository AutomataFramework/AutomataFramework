import { expect, test } from 'bun:test'
import type { GpuInfo } from '../packages/core/src/render.ts'
import { passes, qualityPresets } from '../packages/3d/src/appearance/passes.ts'
import { traceTable } from '../packages/3d/src/look/notes.ts'
import { plainLook } from '../packages/3d/src/look-definition/definition.ts'
import { modernLook } from '../packages/3d/src/modern.ts'
import { vintageLook } from '../packages/3d/src/vintage.ts'

const webgpu: GpuInfo = {
  api: 'webgpu',
  name: 'WebGPU',
  limits: { maxTextureSize: 8192, maxColourTargets: 8, storageBuffers: 8 },
  features: new Set(['float32-filterable', 'indirect-first-instance']),
}
const webgl2: GpuInfo = {
  api: 'webgl2',
  name: 'WebGL2',
  limits: { ...webgpu.limits, storageBuffers: 0 },
  features: new Set(),
}

test('each tier has a trace rule for each light and a fit decision for every pass setting', () => {
  // Section 4.3 has no new lines yet. Add each future line with its capability cases here.
  const baseline = [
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
    'minimumScale',
    'lineScale',
    'lineDistance',
  ] as const
  for (const [tier, schema] of Object.entries(passes.unwrap().shape))
    expect(Object.keys(schema.unwrap().shape).toSorted(), tier).toEqual(baseline.toSorted())
  for (const key of baseline)
    expect(Object.keys(traceTable[key]).toSorted(), key).toEqual(['physical', 'plain', 'retro'])
})

for (const look of [plainLook(), vintageLook(), modernLook()])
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
