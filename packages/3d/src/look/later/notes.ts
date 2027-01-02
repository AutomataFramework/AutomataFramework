import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', engine: 'read' } as const
export const engineOnly = { plain: 'unread', engine: 'read' } as const
const passNotes = {
  gpuCulling: engineOnly,
  detailLevels: engineOnly,
  lightCookies: engineOnly,
  areaLights: engineOnly,
  gpuParticles: engineOnly,
  grassBlades: engineOnly,
  depthOfField: allLights,
  post: allLights,
  fogModel: allLights,
  sunShadow: allLights,
  staticSunShadow: engineOnly,
  softShadows: engineOnly,
  capsuleShadows: engineOnly,
  lightShafts: engineOnly,
  views: allLights,
  materialPasses: engineOnly,
  materialLobes: engineOnly,
  decals: engineOnly,
  volumetricFog: {
    plain: (passes: LaterPasses) => (passes.volumetricFog === 'froxel' ? ('unread' as const) : ('read' as const)),
    engine: 'read',
  },
  fogVolumes: engineOnly,
  motionBlur: engineOnly,
  upscale: allLights,
  reflections: engineOnly,
  lightmapFilter: engineOnly,
  specularAntiAliasing: engineOnly,
  clouds: engineOnly,
  globalLight: engineOnly,
  sky: engineOnly,
} as const satisfies Record<
  keyof LaterPasses,
  Record<'plain' | 'engine', 'read' | 'unread' | ((passes: LaterPasses) => unknown)>
>

export const laterNotes = {
  ...passNotes,
  painted: engineOnly,
} as const
