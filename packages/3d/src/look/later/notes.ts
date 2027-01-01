import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', engine: 'read' } as const
export const laterNotes = {
  post: allLights,
  fogModel: allLights,
  sunShadow: allLights,
  views: allLights,
  volumetricFog: {
    plain: (passes: LaterPasses) => (passes.volumetricFog === 'froxel' ? ('unread' as const) : ('read' as const)),
    engine: 'read',
  },
  fogVolumes: { plain: 'unread', engine: 'read' },
  clouds: { plain: 'unread', engine: 'read' },
  sky: { plain: 'unread', engine: 'read' },
  painted: { plain: 'unread', engine: 'read' },
} as const
