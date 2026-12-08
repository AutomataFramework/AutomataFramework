import type { SaveRow } from '../host/host.ts'

const kept = (row: SaveRow): boolean => !row.empty && row.unread !== true

/**
 * The order "Your saves" shows: the Autosave first when it holds a save (owner, D2: pinned to the top), then every
 * other save, the newest first, then the saves this game cannot read, then the empty slots in slot order.
 */
export function savesInOrder(rows: SaveRow[]): SaveRow[] {
  const saves = rows
    .filter(kept)
    .toSorted((a, b) => Number(b.slot === 'auto') - Number(a.slot === 'auto') || b.savedAt - a.savedAt)
  return [...saves, ...rows.filter((row) => row.unread === true), ...rows.filter((row) => row.empty)]
}

/** What "Save your game" lists: Save 1 to 3 in slot order, never the Autosave, which only the game writes. */
export const saveSlots = (rows: SaveRow[]): SaveRow[] =>
  rows.filter((row) => row.slot !== 'auto').toSorted((a, b) => a.slot.localeCompare(b.slot))

/** The slot "Save your game" points the player at: the first empty one, else the oldest save it may write over. */
export function mainSaveSlot(rows: SaveRow[]): string | undefined {
  const slots = saveSlots(rows)
  return (slots.find((row) => row.empty) ?? slots.filter(kept).toSorted((a, b) => a.savedAt - b.savedAt)[0])?.slot
}

/** When a save was made, in plain words: "Today 14:05" today, the date and time on any other day. */
export function savedWhen(at: number, now: number, language: string, today: string): string {
  const time = new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(at)
  if (new Date(at).toDateString() === new Date(now).toDateString()) return `${today} ${time}`
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(at)
}

/**
 * The slot a save brought in goes to: the first empty one of Save 1 to 3, or, when all three are full, the one saved
 * longest ago. The autosave slot is the game's own and is never written by hand, and a save this game cannot read is
 * never written over; undefined when no slot is left.
 */
export function importSlot(rows: SaveRow[]): string | undefined {
  const own = rows.filter((row) => row.slot !== 'auto' && row.unread !== true)
  const empty = own.find((row) => row.empty)
  if (empty) return empty.slot
  return own.toSorted((a, b) => a.savedAt - b.savedAt)[0]?.slot
}

/** The name a saved copy gets on the device: the game, the slot and the day, such as `my-game-save-1-2026-11-27.json`. */
export function exportName(gameId: string, slot: string, at: number): string {
  return `${gameId}-save-${slot}-${new Date(at).toISOString().slice(0, 10)}.json`
}
