import type { LookSettings } from '../../appearance/types.ts'
import type { LaterPasses } from '../../appearance/later/passes.ts'

export const vertexLightMode = (look?: LookSettings) => look?.vertexLight ?? 'off'

export const allLights = { plain: 'read', retro: 'read', physical: 'read' } as const
export const laterNotes = {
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
  vertexLight: { plain: 'unread', retro: 'read', physical: 'unread' },
} as const satisfies Record<
  keyof LaterPasses | 'vertexLight',
  Record<'plain' | 'retro' | 'physical', 'read' | 'unread' | ((passes: LaterPasses) => unknown)>
>
