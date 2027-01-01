import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', retro: 'read', physical: 'read' } as const
export const laterNotes = {
  post: allLights,
  fogModel: allLights,
  sunShadow: allLights,
  views: allLights,
  volumetricFog: {
    plain: (passes: LaterPasses) => (passes.volumetricFog === 'froxel' ? ('unread' as const) : ('read' as const)),
    physical: 'read',
    retro: (passes: LaterPasses) =>
      passes.volumetricFog === 'froxel'
        ? ({ omitted: { node: 'volumetricFog', reason: 'Vintage keeps its own fog.' }, unread: false } as const)
        : ('read' as const),
  },
  clouds: { plain: 'unread', retro: 'read', physical: 'read' },
  sky: { plain: 'unread', retro: 'unread', physical: 'read' },
  painted: { plain: 'unread', retro: 'read', physical: 'unread' },
} as const satisfies Record<
  keyof LaterPasses | 'painted',
  Record<'plain' | 'retro' | 'physical', 'read' | 'unread' | ((passes: LaterPasses) => unknown)>
>
