import { field, type QualityLevel, type RenderType } from '@automataframework/core'
import { z } from 'zod'

export type LaterPasses = {
  /** Maximum game cameras drawn into textures per frame. Editor panes are free. */
  views: number
  sky: 'gradient' | 'scattering'
  clouds: 'off' | 'layer' | 'volume'
}

export const laterDefaults: LaterPasses = { views: 0, sky: 'gradient', clouds: 'off' }
const ceilings = { low: 1, medium: 1, high: 2, ultra: 4 }

export function laterFields(tier: QualityLevel) {
  const clouds: z.ZodType<LaterPasses['clouds'], LaterPasses['clouds']> =
    tier === 'low'
      ? z.literal('off')
      : tier === 'medium'
        ? z.enum(['off', 'layer'])
        : z.enum(['off', 'layer', 'volume'])
  return {
    views: field(z.int().min(0).max(ceilings[tier]).default(laterDefaults.views), {
      label: 'Second views',
      unit: 'count',
    }),
    sky: field((tier === 'low' ? z.literal('gradient') : z.enum(['gradient', 'scattering'])).default('gradient'), {
      label: 'Sky',
    }),
    clouds: field(clouds.default('off'), { label: 'Clouds' }),
  }
}

type Capability = (gpu: RenderType<'gpu'>) => boolean
const supported: Record<keyof LaterPasses, Capability> = {
  clouds: (gpu) => gpu.api === 'webgpu',
  sky: (gpu) =>
    gpu.api === 'webgpu' ||
    gpu.features.has('EXT_color_buffer_float') ||
    gpu.features.has('EXT_color_buffer_half_float'),
  views: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
}

export function fitLater<Settings extends LaterPasses>(gpu: RenderType<'gpu'>, requested: Settings) {
  const passes = { ...requested }
  const lowered = []
  for (const pass of Object.keys(supported) as (keyof LaterPasses)[]) {
    const from = requested[pass],
      to = pass === 'clouds' ? 'layer' : laterDefaults[pass]
    if (from === laterDefaults[pass] || from === to || supported[pass](gpu)) continue
    Object.assign(passes, { [pass]: to })
    lowered.push({ pass, from, to, reason: gpu.name + ' cannot draw ' + pass + '.' })
  }
  return { passes, lowered }
}
