import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', engine: 'read' } as const
export const engineOnly = { plain: 'unread', engine: 'read' } as const
/** Only the probe pass still falls back to environment light. */
export const probeFallback = {
  node: 'probes-reflections',
  reason: 'Using environment light until the selected reflection pass is available.',
}
const passNotes = {
  gpuCulling: engineOnly,
  detailLevels: engineOnly,
  lightCookies: engineOnly,
  gpuParticles: engineOnly,
  grassBlades: engineOnly,
  post: allLights,
  fogModel: allLights,
  sunShadow: allLights,
  staticSunShadow: engineOnly,
  softShadows: engineOnly,
  capsuleShadows: engineOnly,
  views: allLights,
  materialPasses: engineOnly,
  volumetricFog: {
    plain: (passes: LaterPasses) => (passes.volumetricFog === 'froxel' ? ('unread' as const) : ('read' as const)),
    engine: 'read',
  },
  fogVolumes: engineOnly,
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
