import { gameStore, type Simulation, type ReadableStore } from '@automataframework/core'
import type { Hud, Chip } from '../formats/screen-schemas.ts'

export const isChip = (item: { type: string }): item is Chip => ['text', 'bar', 'count', 'icon'].includes(item.type)

/** The value at a path into the game's state, such as `game.score`, as text. */
export function readPath(state: unknown, path: string): string {
  return String(scalar(state, path))
}

function scalar(state: unknown, path: string): string | number {
  let at: unknown = state
  for (const part of path.split('.')) {
    if (at === null || typeof at !== 'object') return ''
    at = (at as Record<string, unknown>)[part]
  }
  if (typeof at === 'number') return at
  return at === undefined || at === null || typeof at === 'object' ? '' : String(at)
}

/**
 * What each HUD item shows now, as text: its value at its path, with `of` giving a count its total
 * ("2/3") or turning a bar's value into a share. Either can read its total from a path.
 */
export function valuesOf(items: readonly Hud['items'][number][], state: unknown): string[] {
  return items.map((item) => {
    if (!isChip(item)) return ''
    const value = readPath(state, item.shows)
    if (item.type === 'text' && item.as === 'words' && value && item.gaps) {
      const gaps = Object.entries(item.gaps).map(([key, path]) => [key, scalar(state, path)])
      return JSON.stringify([value, Object.fromEntries(gaps)])
    }
    if ((item.type !== 'count' && item.type !== 'bar') || item.of === undefined) return value
    const total = typeof item.of === 'number' ? item.of : readPath(state, item.of)
    if (item.type === 'bar') return Number(total) > 0 ? String(Number(value) / Number(total)) : '0'
    return `${value}/${total}`
  })
}

function pathsOf(item: Hud['items'][number]) {
  if (!isChip(item)) return []
  const paths = [item.shows, ...Object.values(item.gaps ?? {})]
  if ((item.type === 'count' || item.type === 'bar') && typeof item.of === 'string') paths.push(item.of)
  return paths
}

export const readsGame = (item: Hud['items'][number]): boolean => pathsOf(item).some((path) => path.startsWith('game.'))

/** Rebind when a new run or HUD takes the screen. Stage values and plain state still need a frame read. */
export function hudBinding(paint: () => void) {
  let previous: Hud | undefined
  let run: Simulation | undefined
  let compare = false
  let stops: (() => void)[] = []
  return (hud: Hud | undefined, simulation: Simulation | undefined) => {
    if (run === simulation && previous === hud) {
      if (compare) paint()
      return
    }
    for (const stop of stops) stop()
    run = simulation
    previous = hud
    compare = false
    const stores = new Set<ReadableStore<unknown>>()
    for (const path of hud?.items.flatMap(pathsOf) ?? []) {
      const [root, name] = path.split('.')
      const store = simulation && root === 'game' && name && gameStore(simulation, name)
      if (store) stores.add(store)
      else compare = true
    }
    stops = [...stores].map((store) => store.listen(paint))
    paint()
  }
}
