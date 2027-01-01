import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', engine: 'read' } as const
const lit = { plain: 'unread', engine: 'read' } as const
const passNotes = {
  detailLevels: { plain: 'unread', engine: 'read' },
  gpuParticles: { plain: 'unread', engine: 'read' },
  post: allLights,
  fogModel: allLights,
  sunShadow: allLights,
  staticSunShadow: lit,
  softShadows: lit,
  capsuleShadows: lit,
  views: allLights,
  materialPasses: { plain: 'unread', engine: 'read' },
  volumetricFog: {
    plain: (passes: LaterPasses) => (passes.volumetricFog === 'froxel' ? ('unread' as const) : ('read' as const)),
    engine: 'read',
  },
  fogVolumes: { plain: 'unread', engine: 'read' },
  reflections: { plain: 'unread', engine: 'read' },
  lightmapFilter: { plain: 'unread', engine: 'read' },
  specularAntiAliasing: { plain: 'unread', engine: 'read' },
  clouds: { plain: 'unread', engine: 'read' },
  sky: { plain: 'unread', engine: 'read' },
} as const satisfies Record<
  keyof LaterPasses,
  Record<'plain' | 'engine', 'read' | 'unread' | ((passes: LaterPasses) => unknown)>
>

export const laterNotes = {
  ...passNotes,
  painted: { plain: 'unread', engine: 'read' },
} as const
