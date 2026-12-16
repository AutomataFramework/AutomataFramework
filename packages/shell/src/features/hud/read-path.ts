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
 * What each HUD item shows now, as text: its value at its path, and for a count with `of` the most too ("2/3"), read
 * from the number written or from its own path into the state.
 */
export function valuesOf(items: readonly Hud['items'][number][], state: unknown): string[] {
  return items.map((item) => {
    const value = readPath(state, item.shows)
    if (item.type !== 'count' || item.of === undefined) return value
    return `${value}/${typeof item.of === 'number' ? item.of : readPath(state, item.of)}`
  })
}

/** True when an item reads the game's store: what it shows, or a count's `of` path. */
export const readsGame = (item: Hud['items'][number]): boolean =>
  [item.shows, item.type === 'count' ? item.of : undefined].some((path) => String(path).startsWith('game.'))
