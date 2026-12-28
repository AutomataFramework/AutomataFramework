import type { QualityLevel } from '@automataframework/core'
import { capacity } from './model/projection.ts'
import type { LightModuleOptions2D, LightQuality2D } from './types.ts'

/** Default per-frame limits for each quality level. */
export const lightQualityPresets2D: Readonly<Record<QualityLevel, LightQuality2D>> = {
  low: {
    maximumLights: 8,
    maximumShadowLights: 4,
    maximumSegments: 128,
    shadowMapWidth: 512,
    softSamples: 0,
    maximumPenumbra: 0,
    lightScale: 0.5,
    maximumGroundShadows: 32,
  },
  medium: {
    maximumLights: 16,
    maximumShadowLights: 8,
    maximumSegments: 256,
    shadowMapWidth: 1024,
    softSamples: 8,
    maximumPenumbra: 16,
    lightScale: 1,
    maximumGroundShadows: 64,
  },
  high: {
    maximumLights: 24,
    maximumShadowLights: 16,
    maximumSegments: 512,
    shadowMapWidth: 1024,
    softSamples: 12,
    maximumPenumbra: 24,
    lightScale: 1,
    maximumGroundShadows: 128,
  },
  ultra: {
    maximumLights: 32,
    maximumShadowLights: 24,
    maximumSegments: 1024,
    shadowMapWidth: 2048,
    softSamples: 16,
    maximumPenumbra: 32,
    lightScale: 1,
    maximumGroundShadows: 256,
  },
}

const levels = ['low', 'medium', 'high', 'ultra'] as const

export function choose(requested: QualityLevel, options: LightModuleOptions2D, maximum: number) {
  for (let index = levels.indexOf(requested); index >= 0; index--) {
    const quality = levels[index]!
    const caps = { ...lightQualityPresets2D[quality], ...options.presets?.[quality] }
    if (Math.max(caps.shadowMapWidth, caps.maximumShadowLights) > maximum) continue
    caps.maximumLights = Math.min(caps.maximumLights, capacity)
    const reason = requested + ' needs a shadow map larger than the device limit of ' + maximum + ' texels.'
    return { requested, quality, caps, lowered: quality === requested ? [] : [{ setting: 'quality', reason }] }
  }
  throw RangeError('No radial shadow map fits the device limit of ' + maximum + ' texels.')
}
