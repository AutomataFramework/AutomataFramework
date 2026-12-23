import type { SaveRow } from '../../host/host.ts'
import { dateWords } from '../../words/numbers.ts'

/**
 * True when the row can be played: it holds a save that reads, or a damaged one with the save before it kept. The one
 * rule for the order, the main card and what can be pressed on "Your saves".
 */
export const plays = (row: SaveRow): boolean =>
  !row.empty && row.unread !== true && (row.damaged !== true || row.earlier === true)

/**
 * The order "Your saves" shows: the Autosave first when it plays (owner, D2: pinned to the top), then every other save
 * that plays, the newest first, then the rest that hold something (newer, damaged), then the empty slots in slot order.
 */
export function savesInOrder(rows: SaveRow[]): SaveRow[] {
  const saves = rows
    .filter(plays)
    .toSorted((a, b) => Number(b.slot === 'auto') - Number(a.slot === 'auto') || b.savedAt - a.savedAt)
  return [...saves, ...rows.filter((row) => !row.empty && !plays(row)), ...rows.filter((row) => row.empty)]
}

/** What "Save your game" lists: Save 1 to 3 in slot order, never the Autosave, which only the game writes. */
export const saveSlots = (rows: SaveRow[]): SaveRow[] =>
  rows.filter((row) => row.slot !== 'auto').toSorted((a, b) => a.slot.localeCompare(b.slot))

/**
 * The slot "Save your game" points the player at: the first empty one, else the oldest it may write over (a damaged
 * one with nothing earlier has no time, so it comes first; a newer one is never written over).
 */
export function mainSaveSlot(rows: SaveRow[]): string | undefined {
  const slots = saveSlots(rows)
  const over = slots.filter((row) => row.unread !== true).toSorted((a, b) => a.savedAt - b.savedAt)
  return (slots.find((row) => row.empty) ?? over[0])?.slot
}

/** When a save was made, in plain words: "Today 14:05" today, the date and time on any other day. */
export function savedWhen(at: number, now: number, language: string, today: string): string {
  const time = dateWords(at, language, 'time')
  const whole = time.replaceAll(/\s/g, '\u00a0')
  if (new Date(at).toDateString() === new Date(now).toDateString()) return `${today} ${whole}`
  return dateWords(at, language, 'dateTime').replace(time, whole)
}

/**
 * The slot a save brought in goes to: the first empty one of Save 1 to 3, or, when all three are full, the one saved
 * longest ago. The autosave slot is the game's own and is never written by hand, and a save this game cannot read
 * (newer or damaged) is never written over; undefined when no slot is left.
 */
export function importSlot(rows: SaveRow[]): string | undefined {
  const own = rows.filter((row) => row.slot !== 'auto' && row.unread !== true && row.damaged !== true)
  const empty = own.find((row) => row.empty)
  if (empty) return empty.slot
  return own.toSorted((a, b) => a.savedAt - b.savedAt)[0]?.slot
}

/** The name a saved copy gets on the device: the game, the slot and the day, such as `my-game-save-1-2026-11-27.json`. */
export function exportName(gameId: string, slot: string, at: number): string {
  return `${gameId}-save-${slot}-${new Date(at).toISOString().slice(0, 10)}.json`
}
