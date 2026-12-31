import type { Hud } from '../formats/screen-schemas.ts'

export type Entry = { item: Hud['items'][number]; index: number }

export const places = ['top', 'top-right', 'bottom-left', 'bottom', 'bottom-right'] as const

export function zones(hud: Hud | undefined, present: (player: number) => boolean, replaying = false) {
  const stats: Entry[] = []
  const objectives: Entry[] = []
  const slots: Record<string, Entry[]> = {}
  let minimap: Entry | undefined
  for (const [index, item] of (hud?.items ?? []).entries()) {
    if (item.player !== undefined && !present(item.player)) continue
    const entry = { item, index }
    const where = item.where ?? 'top-left'
    if (item.type === 'goal') objectives.push(entry)
    else if (item.type === 'minimap') minimap ??= entry
    else if (
      (where === 'top-left' || (replaying && where === 'top' && item.type === 'text')) &&
      (item.type === 'count' || item.type === 'bar' || (item.type === 'text' && item.as !== 'words'))
    )
      stats.push(entry)
    else (slots[where] ??= []).push(entry)
  }
  return { stats, objectives, minimap, slots }
}
