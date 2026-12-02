/**
 * One row of the saves list: the slot, whether it is empty, when it was saved, and what its details read. `unread` is a
 * slot that holds a save this game cannot read (from a newer version): it is kept, never written over.
 */
export type SaveRow = { slot: string; empty: boolean; unread?: boolean; savedAt: number; values: string[] }

/** The order the saves screen shows: every save, the newest first, then the empty slots in slot order. */
export function savesInOrder(rows: SaveRow[]): SaveRow[] {
  const kept = rows.filter((row) => !row.empty && !row.unread).toSorted((a, b) => b.savedAt - a.savedAt)
  return [...kept, ...rows.filter((row) => row.unread === true), ...rows.filter((row) => row.empty)]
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
