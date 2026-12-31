import { laterDefaults, fitLater } from '../../appearance/later/passes.ts'
import { qualityPresets } from '../../appearance/passes.ts'
import type { RenderType } from '@automataframework/core'
import type { PassSettings } from '../../appearance/types.ts'
import type { LoweredPass } from '../../look/adapter.ts'
import type { LookFeatures } from '../features/features.ts'

export function fit(gpu: RenderType<'gpu'>, passes: PassSettings, shading: LookFeatures['shading']) {
  const result = fitLater(gpu, passes)
  if (shading !== 'physical' || gpu.api === 'webgpu') return result
  const { passes: fitted } = result
  const lowered: LoweredPass[] = [...result.lowered]
  for (const pass of Object.keys(qualityPresets.low) as (keyof typeof passes)[]) {
    if (Object.hasOwn(laterDefaults, pass)) continue
    if (pass === 'outlineSeams' || pass === 'bloomKeys') continue
    if (pass === 'lineDistance' || pass === 'lineScale') continue
    if (pass === 'pixelRatio' || pass === 'resolutionScale' || pass === 'minimumScale') continue
    const from = passes[pass],
      to = qualityPresets.low[pass]
    if (from === to) continue
    Object.assign(fitted, { [pass]: to })
    lowered.push({ pass, from, to, reason: 'A4 limits physical lighting on WebGL2 to the low preset.' })
  }
  return { passes: fitted, lowered }
}
