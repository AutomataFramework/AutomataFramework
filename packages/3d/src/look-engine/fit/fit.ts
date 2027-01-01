import { laterDefaults, fitLater, floatTargets } from '../../appearance/later/passes.ts'
import { qualityPresets } from '../../appearance/passes.ts'
import type { RenderType } from '@automataframework/core'
import type { PassSettings } from '../../appearance/types.ts'
import type { LoweredPass } from '../../look/adapter.ts'
import type { LookFeatures } from '../features/features.ts'

export function fit(gpu: RenderType<'gpu'>, passes: PassSettings, shading: LookFeatures['shading']) {
  const result = fitLater(gpu, passes)
  const { passes: fitted } = result
  const lowered: LoweredPass[] = [...result.lowered]
  // WebGL2 physical lighting already selects the eight-bit Low presenter.
  if (shading !== 'physical' || gpu.api === 'webgpu') {
    const needsFloat =
      passes.hdr || passes.antiAliasing === 'temporal' || passes.contactShadows || passes.exposure === 'reduction'
    if (passes.post === 'film' && needsFloat && !floatTargets(gpu)) {
      fitted.post = 'screen'
      lowered.push({
        pass: 'post',
        from: 'film',
        to: 'screen',
        reason: gpu.name + ' lacks floating-point render targets for film.',
      })
    }
    return { passes: fitted, lowered }
  }
  for (const pass of Object.keys(qualityPresets.low) as (keyof typeof passes)[]) {
    if (Object.hasOwn(laterDefaults, pass)) continue
    if (pass === 'specularOcclusion' && passes.specularAntiAliasing) continue
    if (pass === 'antiAliasing' && passes.antiAliasing === 'off') continue
    if (pass === 'bloom' && passes.post === 'screen') continue
    if (pass === 'paletteTable' || pass === 'outlineSeams' || pass === 'bloomKeys') continue
    if (pass === 'lineDistance' || pass === 'lineScale') continue
    if (pass === 'pixelRatio' || pass === 'resolutionScale' || pass === 'minimumScale') continue
    const from = passes[pass],
      to =
        pass === 'localShadows' && passes.sunShadow === 'map'
          ? Math.min(passes.localShadows, qualityPresets.low.lights)
          : qualityPresets.low[pass]
    if (from === to) continue
    Object.assign(fitted, { [pass]: to })
    lowered.push({ pass, from, to, reason: 'A4 limits physical lighting on WebGL2 to the low preset.' })
  }
  return { passes: fitted, lowered }
}
