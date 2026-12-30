import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', retro: 'read', physical: 'read' } as const
export const laterNotes = {
  views: allLights,
} as const satisfies Record<keyof LaterPasses, Record<'plain' | 'retro' | 'physical', 'read' | 'unread'>>
