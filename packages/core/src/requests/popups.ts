import type { Simulation } from '../engine/types.ts'
import { request } from '../simulation/effects.ts'
import { takeEffects } from '../simulation/run.ts'

export type Popup = { word: string; player?: number; icon?: string; count?: number; fills?: Record<string, string> }

const popups = request<Popup>('popups', {
  add(items, item) {
    const existing = items.find(
      (one) =>
        one.word === item.word &&
        one.player === item.player &&
        (item.count === undefined ? one.count === undefined : one.count !== undefined && one.icon === item.icon),
    )
    if (existing) {
      if (existing.count !== undefined) existing.count += item.count ?? 0
      return
    }
    if (items.length === 16) items.shift()
    items.push(item)
  },
})

/** Queue a message once per player between reads. Omit the player to address everyone. */
export function popup(simulation: Simulation, word: string, { player }: { player?: number } = {}): void {
  simulation.emit(popups, player === undefined ? { word } : { word, player })
}

/** Combine repeated notices between reads without merging them with plain pop-ups. */
export function notice(
  simulation: Simulation,
  word: string,
  {
    icon,
    count = 1,
    fills,
    player,
  }: {
    icon?: string | undefined
    count?: number | undefined
    fills?: Record<string, string> | undefined
    player?: number | undefined
  } = {},
): void {
  const item: Popup = { word, count }
  if (player !== undefined) item.player = player
  if (icon !== undefined) item.icon = icon
  if (fills) item.fills = { ...fills }
  simulation.emit(popups, item)
}

export function takePopupDetails(simulation: Simulation | undefined): Popup[] {
  return simulation ? takeEffects(simulation, popups) : []
}
export function takePopups(simulation: Simulation | undefined): string[] {
  return takePopupDetails(simulation).map(({ word }) => word)
}
