import { field, type QualityLevel } from '@automataframework/core'
import { laterDefaults, laterFields } from './later/passes.ts'
import { z } from 'zod'
import type { PassSettings } from './types.ts'

function preset(index: number): PassSettings {
  const pick = <const Value>(...values: [Value, Value, Value, Value]) => values[index]!
  return {
    ...laterDefaults,
    paletteTable: 0,
    translucentSplats: pick(0, 16384, 65536, 131072),
    shadowCascades: index + 1,
    shadowReach: index === 0 ? 16 : 8,
    localShadows: pick(0, 0, 4, 8),
    shadowSize: index < 2 ? 1024 : 2048,
    shadowTaps: pick(4, 9, 16, 16),
    lights: pick(4, 16, 64, 256),
    clusteredLights: index > 0,
    skyCubeSize: pick(64, 128, 256, 256),
    lightFieldCoefficients: index ? 9 : 4,
    ambientOcclusion: pick('off', 'off', 'half', 'full'),
    contactShadows: pick(0, 0, 8, 16),
    specularOcclusion: index >= 2,
    outlineSeams: false,
    bloom: pick(0, 3, 4, 6),
    antiAliasing: index ? 'temporal' : 'fast',
    hdr: index > 0,
    refraction: index > 0,
    caustics: index >= 2,
    waves: pick(2, 4, 6, 8),
    exposure: pick('areas', 'reduction', 'bloom-histogram', 'bloom-histogram'),
    lineScale: 1,
    resolutionScale: 'dynamic',
    minimumScale: index === 3 ? 0.75 : 0.67,
  }
}
/** Maps each quality level to its rendering pass settings. */
export const qualityPresets: Readonly<Record<QualityLevel, PassSettings>> = Object.freeze({
  low: Object.freeze(preset(0)),
  medium: Object.freeze(preset(1)),
  high: Object.freeze(preset(2)),
  ultra: Object.freeze(preset(3)),
})

const scale = z.number().positive().max(2)
const lineDistance = z
  .strictObject({
    near: field(z.number().nonnegative(), { label: 'Near', unit: 'metre' }),
    far: field(z.number().positive(), { label: 'Far', unit: 'metre' }),
    step: field(z.int().min(1).optional(), { label: 'Line step', unit: 'count' }),
    maxRate: field(z.number().nonnegative().optional(), { label: 'Maximum line rate', unitless: 'Lines per 25 ms' }),
    farScale: field(scale, { label: 'Far line scale', unitless: 'Multiplier' }),
  })
  .superRefine(({ near, far }, context) => {
    if (far <= near) context.addIssue({ code: 'custom', path: ['far'], message: 'Far must be greater than near.' })
  })

function level(tier: QualityLevel) {
  const base = qualityPresets[tier]
  const signed = z.number().min(-1).max(1)
  const count = z.int().nonnegative()
  const share = z.number().positive().max(1)
  return z
    .strictObject({
      ...laterFields(tier),
      paletteTable: field(z.literal([0, 64]).default(base.paletteTable), { label: 'Palette table', unit: 'count' }),
      translucentSplats: field(count.default(base.translucentSplats), { label: 'Sorted splats', unit: 'count' }),
      shadowCascades: field(count.max(4).default(base.shadowCascades), { label: 'Sun cascades', unit: 'count' }),
      shadowReach: field(z.number().positive().default(base.shadowReach), { label: 'First cascade', unit: 'metre' }),
      localShadows: field(count.default(base.localShadows), { label: 'Local shadows', unit: 'count' }),
      shadowSize: field(z.literal([1024, 2048]).default(base.shadowSize), { label: 'Shadow size', unit: 'pixel' }),
      shadowTaps: field(z.literal([4, 9, 16]).default(base.shadowTaps), { label: 'Shadow samples', unit: 'count' }),
      lights: field(count.default(base.lights), { label: 'Lights', unit: 'count' }),
      clusteredLights: field(z.boolean().default(base.clusteredLights), { label: 'Cluster lights' }),
      skyCubeSize: field(z.literal([64, 128, 256]).default(base.skyCubeSize), {
        label: 'Sky cube size',
        unit: 'pixel',
      }),
      lightFieldCoefficients: field(z.literal([4, 9]).default(base.lightFieldCoefficients), {
        label: 'Probe coefficients',
        unit: 'count',
      }),
      ambientOcclusion: field(z.enum(['off', 'half', 'full']).default(base.ambientOcclusion), {
        label: 'Ambient occlusion',
      }),
      contactShadows: field(z.literal([0, 4, 8, 16]).default(base.contactShadows), {
        label: 'Contact shadow steps',
        unit: 'count',
      }),
      specularOcclusion: field(z.boolean().default(base.specularOcclusion), { label: 'Specular occlusion' }),
      outlineSeams: field(z.boolean().default(base.outlineSeams), { label: 'Outline seams' }),
      bloomKeys: z
        .strictObject({
          brightness: field(z.tuple([z.number().nonnegative(), z.number().nonnegative()]).readonly(), {
            label: 'Brightness key',
            control: 'vector2D',
            unitless: 'Largest channel',
          }),
          warmth: field(z.tuple([signed, signed]).readonly(), {
            label: 'Warmth key',
            control: 'vector2D',
            unitless: 'Red less blue',
          }),
        })
        .optional(),
      bloom: field(count.default(base.bloom), { label: 'Bloom steps', unit: 'count' }),
      antiAliasing: field(z.enum(['off', 'fast', 'temporal', 'edges']).default(base.antiAliasing), {
        label: 'Anti-aliasing',
      }),
      hdr: field(z.boolean().default(base.hdr), { label: 'High dynamic range' }),
      refraction: field(z.boolean().default(base.refraction), { label: 'Refraction' }),
      caustics: field(z.boolean().default(base.caustics), { label: 'Caustics' }),
      waves: field(count.default(base.waves), { label: 'Waves', unit: 'count' }),
      exposure: field(z.enum(['off', 'areas', 'reduction', 'bloom-histogram']).default(base.exposure), {
        label: 'Exposure',
      }),
      lineScale: field(scale.default(base.lineScale), { label: 'Line scale', unitless: 'Multiplier' }),
      lineDistance: lineDistance.optional(),
      pixelRatio: field(z.number().positive().optional(), {
        label: 'Pixel ratio',
        unitless: 'Device pixels per CSS pixel',
      }),
      resolutionScale: field(z.union([share, z.literal('dynamic')]).default(base.resolutionScale), {
        label: 'Resolution scale',
        unit: 'share',
      }),
      minimumScale: field(share.default(base.minimumScale), { label: 'Minimum scale', unit: 'share' }),
    })
    .default(base)
}
export const passes = z
  .strictObject({
    low: level('low'),
    medium: level('medium'),
    high: level('high'),
    ultra: level('ultra'),
  })
  .default(qualityPresets)
