import type { LaterPasses } from '../../appearance/later/passes.ts'

export const allLights = { plain: 'read', retro: 'read', physical: 'read' } as const
export const laterNotes = {
  views: allLights,
  clouds: { plain: 'unread', retro: 'read', physical: 'read' },
  sky: { plain: 'unread', retro: 'unread', physical: 'read' },
} as const satisfies Record<keyof LaterPasses, Record<'plain' | 'retro' | 'physical', 'read' | 'unread'>>
