import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', retro: 'read', physical: 'read' } as const
export const laterNotes = {
  detailLevels: { plain: 'unread', retro: 'read', physical: 'read' },
  grassBlades: { plain: 'unread', retro: 'read', physical: 'read' },
  post: allLights,
  fogModel: allLights,
  sunShadow: allLights,
  views: allLights,
  materialPasses: { plain: 'unread', retro: 'read', physical: 'read' },
  volumetricFog: {
    plain: (passes: LaterPasses) => (passes.volumetricFog === 'froxel' ? ('unread' as const) : ('read' as const)),
    physical: 'read',
    retro: 'read',
  },
  fogVolumes: { plain: 'unread', retro: 'read', physical: 'read' },
  lightmapFilter: { plain: 'unread', retro: 'read', physical: 'read' },
  specularAntiAliasing: { plain: 'unread', retro: 'read', physical: 'read' },
  clouds: { plain: 'unread', retro: 'read', physical: 'read' },
  sky: { plain: 'unread', retro: 'read', physical: 'read' },
  painted: { plain: 'unread', retro: 'read', physical: 'unread' },
} as const satisfies Record<
  keyof LaterPasses | 'painted',
  Record<'plain' | 'retro' | 'physical', 'read' | 'unread' | ((passes: LaterPasses) => unknown)>
>
