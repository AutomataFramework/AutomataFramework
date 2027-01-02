import { field, type QualityLevel, type RenderType } from '@automataframework/core'
import { z } from 'zod'

/** Selects spatial reconstruction or temporal reconstruction with per-view history. */
export type UpscaleMode = 'off' | 'spatial' | 'temporal'

export type LaterPasses = {
  /** Blur outside the focal plane for photos and cutscenes, or throughout play. */
  depthOfField: 'off' | 'photo' | 'always'
  /** Gather along motion vectors in photos and cutscenes, or also during play. */
  motionBlur: 'off' | 'photo' | 'always'
  /** Reconstruct a reduced view at display resolution, optionally with frame history. */
  upscale: UpscaleMode
  /** Maximum additional material draws per thing. */
  materialPasses: number
  /** Maximum live surface marks. Vintage draws the newest sixteen. */
  decals: number
  /** Select mesh detail by projected error and blend changes over eight frames. */
  detailLevels: boolean
  /** Use compute to cull rigid meshes and issue indirect draws. */
  gpuCulling: boolean
  /** Project spot masks and angular profiles for the first sixteen pictured lamps. */
  lightCookies: boolean
  /** Maximum number of rectangular emitters per view. */
  areaLights: number
  gpuParticles: number
  /** Maximum number of decorative plants across all sectors. */
  grassBlades: number
  /** Maximum game cameras drawn into textures per frame. Editor panes are free. */
  views: number
  /** Selects keyed screen grading or the film post-processing chain. */
  post: 'screen' | 'film'
  /** Distance haze or height-dependent extinction. */
  fogModel: 'distance' | 'height'
  /** Directional shadow projection. */
  sunShadow: 'off' | 'map' | 'cascades'
  /** Reuse static sun depth until the light, bounds or casters change. */
  staticSunShadow: boolean
  /** Enable authored physical finishes on High and Ultra. */
  materialLobes: boolean
  /** Widen the sun filter with distance from the blocker. */
  softShadows: boolean
  /** Maximum number of posed bone capsules casting directional shadows. */
  capsuleShadows: number
  /** March toward the sun at half resolution unless froxel fog already scatters its light. */
  lightShafts: 'off' | 'screen'
  /** Maximum local fog volumes, limited to four with analytic fog. */
  fogVolumes: number
  volumetricFog: 'off' | 'froxel'
  sky: 'gradient' | 'scattering'
  /** Screen hits replace environment light on smooth surfaces. */
  reflections: 'off' | 'probes' | 'screen' | 'planar'
  lightmapFilter: 'bilinear' | 'bicubic'
  /** Widen highlights from screen-space normal variation. Available from medium quality. */
  specularAntiAliasing: boolean
  clouds: 'off' | 'layer' | 'volume'
  /** Use baked lighting, sample nearby probes per pixel or trace indirect light on screen. */
  globalLight: 'baked' | 'probes' | 'screen'
}

export const laterDefaults: LaterPasses = {
  depthOfField: 'off',
  motionBlur: 'off',
  upscale: 'off',
  detailLevels: false,
  gpuCulling: false,
  lightCookies: false,
  areaLights: 0,
  gpuParticles: 0,
  grassBlades: 0,
  post: 'film',
  fogModel: 'height',
  sunShadow: 'cascades',
  staticSunShadow: false,
  materialLobes: false,
  softShadows: false,
  capsuleShadows: 0,
  lightShafts: 'off',
  materialPasses: 0,
  decals: 0,
  views: 0,
  sky: 'gradient',
  fogVolumes: 0,
  volumetricFog: 'off',
  lightmapFilter: 'bilinear',
  specularAntiAliasing: false,
  clouds: 'off',
  globalLight: 'baked',
  reflections: 'off',
}
const areaLimits = { low: 0, medium: 0, high: 2, ultra: 8 }
const capsuleLimits = { low: 0, medium: 8, high: 16, ultra: 32 }
const particleLimits = { low: 0, medium: 4096, high: 16384, ultra: 65536 }
export const bladeLimits = { low: 2000, medium: 10000, high: 40000, ultra: 200000 }
export const drawLimits = { low: 150, medium: 300, high: 600, ultra: 2000 } as const
const decalLimits = { low: 16, medium: 64, high: 256, ultra: 1024 }
const links = { low: 1, medium: 2, high: 3, ultra: 3 }
const volumeLimits = { low: 2, medium: 4, high: 8, ultra: 16 }
const ceilings = { low: 1, medium: 1, high: 2, ultra: 4 }

export function laterFields(tier: QualityLevel) {
  const focus: z.ZodType<LaterPasses['depthOfField'], LaterPasses['depthOfField']> =
    tier === 'low' ? z.literal('off') : tier === 'ultra' ? z.enum(['off', 'photo', 'always']) : z.enum(['off', 'photo'])
  const motionBlur: z.ZodType<LaterPasses['motionBlur'], LaterPasses['motionBlur']> =
    tier === 'ultra'
      ? z.enum(['off', 'photo', 'always'])
      : tier === 'high'
        ? z.enum(['off', 'photo'])
        : z.literal('off')
  const upscale: z.ZodType<LaterPasses['upscale'], LaterPasses['upscale']> =
    tier === 'low' || tier === 'medium' ? z.enum(['off', 'spatial']) : z.enum(['off', 'spatial', 'temporal'])
  const clouds: z.ZodType<LaterPasses['clouds'], LaterPasses['clouds']> =
    tier === 'low'
      ? z.literal('off')
      : tier === 'medium'
        ? z.enum(['off', 'layer'])
        : z.enum(['off', 'layer', 'volume'])
  const globalLight: z.ZodType<LaterPasses['globalLight'], LaterPasses['globalLight']> =
    tier === 'ultra'
      ? z.enum(['baked', 'probes', 'screen'])
      : tier === 'high'
        ? z.enum(['baked', 'probes'])
        : z.literal('baked')
  const reflections: z.ZodType<LaterPasses['reflections'], LaterPasses['reflections']> =
    tier === 'low'
      ? z.literal('off')
      : tier === 'medium'
        ? z.enum(['off', 'probes'])
        : z.enum(['off', 'probes', 'screen', 'planar'])
  return {
    depthOfField: field(focus.default('off'), { label: 'Depth of field' }),
    motionBlur: field(motionBlur.default('off'), { label: 'Motion blur' }),
    upscale: field(upscale.default('off'), { label: 'Upscale' }),
    detailLevels: field(z.boolean().default(false), { label: 'Mesh detail levels' }),
    gpuCulling: field((tier === 'low' ? z.literal(false) : z.boolean()).default(false), {
      label: 'Indirect mesh culling',
    }),
    lightCookies: field((tier === 'low' ? z.literal(false) : z.boolean()).default(false), {
      label: 'Spot profiles and cookies',
    }),
    areaLights: field(z.int().min(0).max(areaLimits[tier]).default(0), { label: 'Area lights', unit: 'count' }),
    gpuParticles: field(z.int().min(0).max(particleLimits[tier]).default(0), {
      label: 'Compute particles',
      unit: 'count',
    }),
    grassBlades: field(z.int().min(0).max(bladeLimits[tier]).default(0), { label: 'Grass blades', unit: 'count' }),
    post: field(z.enum(['screen', 'film']).default(laterDefaults.post), { label: 'Post-processing' }),
    fogModel: field(z.enum(['distance', 'height']).default(laterDefaults.fogModel), { label: 'Fog model' }),
    sunShadow: field(z.enum(['off', 'map', 'cascades']).default(laterDefaults.sunShadow), { label: 'Sun shadows' }),
    staticSunShadow: field(z.boolean().default(false), { label: 'Cache static sun shadows' }),
    materialLobes: field((tier === 'low' || tier === 'medium' ? z.literal(false) : z.boolean()).default(false), {
      label: 'Physical material lobes',
    }),
    softShadows: field((tier === 'low' || tier === 'medium' ? z.literal(false) : z.boolean()).default(false), {
      label: 'Soft sun shadows',
    }),
    capsuleShadows: field(z.int().min(0).max(capsuleLimits[tier]).default(0), {
      label: 'Bone shadows',
      unit: 'count',
    }),
    lightShafts: field((tier === 'low' ? z.literal('off') : z.enum(['off', 'screen'])).default('off'), {
      label: 'Light shafts',
    }),
    materialPasses: field(z.int().min(0).max(links[tier]).default(0), {
      label: 'Additional material passes',
      unit: 'count',
    }),
    decals: field(z.int().min(0).max(decalLimits[tier]).default(0), { label: 'Decals', unit: 'count' }),
    views: field(z.int().min(0).max(ceilings[tier]).default(laterDefaults.views), {
      label: 'Second views',
      unit: 'count',
    }),
    sky: field((tier === 'low' ? z.literal('gradient') : z.enum(['gradient', 'scattering'])).default('gradient'), {
      label: 'Sky',
    }),
    fogVolumes: field(z.int().min(0).max(volumeLimits[tier]).default(0), { label: 'Fog volumes', unit: 'count' }),
    volumetricFog: field((tier === 'low' ? z.literal('off') : z.enum(['off', 'froxel'])).default('off'), {
      label: 'Volumetric fog',
    }),
    lightmapFilter: field(
      (tier === 'low' ? z.literal('bilinear') : z.enum(['bilinear', 'bicubic'])).default('bilinear'),
      { label: 'Lightmap filter' },
    ),
    specularAntiAliasing: field((tier === 'low' ? z.literal(false) : z.boolean()).default(false), {
      label: 'Specular anti-aliasing',
    }),
    clouds: field(clouds.default('off'), { label: 'Clouds' }),
    globalLight: field(globalLight.default('baked'), { label: 'Global light' }),
    reflections: field(reflections.default('off'), { label: 'Reflections' }),
  }
}

type Capability = (gpu: RenderType<'gpu'>) => boolean
export const floatTargets: Capability = (gpu) =>
  gpu.api === 'webgpu' || gpu.features.has('EXT_color_buffer_float') || gpu.features.has('EXT_color_buffer_half_float')
export const supportsScreenLight: Capability = (gpu) =>
  gpu.api === 'webgpu' && gpu.features.has('rg11b10ufloat-renderable')
export const canCull: Capability = (gpu) => gpu.api === 'webgpu' && gpu.features.has('indirect-first-instance')
const spareUnits: Capability = ({ limits }) =>
  !('spareTextureUnits' in limits) || (typeof limits.spareTextureUnits === 'number' && limits.spareTextureUnits > 8)
const supported: Record<keyof LaterPasses, Capability> = {
  grassBlades: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
  detailLevels: () => true,
  gpuCulling: canCull,
  // Both backends can sample the atlas unless the host reports a tighter per-pass budget.
  lightCookies: spareUnits,
  areaLights: spareUnits,
  gpuParticles: (gpu) => gpu.api === 'webgpu',
  post: () => true,
  fogModel: () => true,
  sunShadow: () => true,
  staticSunShadow: () => true,
  materialLobes: () => true,
  softShadows: () => true,
  capsuleShadows: () => true,
  lightShafts: () => true,
  fogVolumes: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
  volumetricFog: (gpu) => gpu.api === 'webgpu',
  lightmapFilter: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
  specularAntiAliasing: () => true,
  clouds: (gpu) => gpu.api === 'webgpu',
  globalLight: supportsScreenLight,
  depthOfField: floatTargets,
  sky: floatTargets,
  motionBlur: floatTargets,
  upscale: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
  reflections: floatTargets,
  materialPasses: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
  decals: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
  views: (gpu) => gpu.api === 'webgpu' || gpu.api === 'webgl2',
}

export function fitLater<Settings extends LaterPasses>(gpu: RenderType<'gpu'>, requested: Settings) {
  const passes = { ...requested }
  const lowered = []
  for (const pass of Object.keys(supported) as (keyof LaterPasses)[]) {
    const from = requested[pass],
      to =
        pass === 'clouds' ? 'layer' : pass === 'globalLight' || pass === 'reflections' ? 'probes' : laterDefaults[pass]
    if (pass === 'reflections' && from !== 'screen') continue
    if (from === laterDefaults[pass] || from === to || supported[pass](gpu)) continue
    if (pass === 'volumetricFog') {
      // Keep the opt-in distinct from the original off path on the fallback renderer.
      lowered.push({ pass, from, to: 'analytic', reason: gpu.name + ' uses analytic height fog without compute.' })
      continue
    }
    Object.assign(passes, { [pass]: to })
    const reason =
      pass === 'gpuCulling'
        ? gpu.name +
          ' lacks compute or indirect instance draws. Using CPU frustum and sector culling with direct draws.'
        : pass === 'reflections'
          ? gpu.name + ' needs float targets for screen reflections. Using baked probes.'
          : gpu.name + ' cannot draw ' + pass + '.'
    lowered.push({ pass, from, to, reason })
  }
  return { passes, lowered }
}
