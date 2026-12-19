import type { Hud } from '../formats/formats.ts'

/** The value at a path into the game's state, such as `game.score`, as text. */
export function readPath(state: unknown, path: string): string {
  let at: unknown = state
  for (const part of path.split('.')) {
    if (at === null || typeof at !== 'object') return ''
    at = (at as Record<string, unknown>)[part]
  }
  return at === undefined || at === null || typeof at === 'object' ? '' : String(at)
}

/**
 * What each HUD item shows now, as text: its value at its path, with `of` giving a count its total
 * ("2/3") or turning a bar's value into a share. Either can read its total from a path.
 */
export function valuesOf(items: readonly Hud['items'][number][], state: unknown): string[] {
  return items.map((item) => {
    const value = readPath(state, item.shows)
    if ((item.type !== 'count' && item.type !== 'bar') || item.of === undefined) return value
    const total = typeof item.of === 'number' ? item.of : readPath(state, item.of)
    if (item.type === 'bar') return Number(total) > 0 ? String(Number(value) / Number(total)) : '0'
    return `${value}/${total}`
  })
}

/** True when an item reads the game's store: what it shows, or a count or bar's `of` path. */
export const readsGame = (item: Hud['items'][number]): boolean =>
  [item.shows, item.type === 'count' || item.type === 'bar' ? item.of : undefined].some((path) =>
    String(path).startsWith('game.'),
  )
