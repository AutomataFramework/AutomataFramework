/**
 * How a drop-down's heading says whether its rows show: `data-fold="open"` or `data-fold="closed"` on the heading.
 * The drop-down writes it; the controls strip reads it to say "Open" or "Close" (criterion 16).
 */
export type Fold = 'open' | 'closed'

/** The fold a heading's `data-fold` mark says, or undefined when the part is no heading. */
export const foldOf = (mark: string | null): Fold | undefined =>
  mark === 'open' || mark === 'closed' ? mark : undefined

/** What a press on the heading `id` leaves open: it, or none when it was the open one. One is open at a time. */
export const pressed = (open: string | undefined, id: string): string | undefined => (open === id ? undefined : id)

/**
 * The drop-down open on each screen (a Memento kept in memory for this visit of the page, never in the settings): none
 * on a first visit, and the one last opened on coming back.
 */
export function createFolds() {
  const open = new Map<string, string>()
  return {
    openOn: (screen: string): string | undefined => open.get(screen),
    /** A press on the heading `id` of `screen`; what is open there now. */
    press(screen: string, id: string): string | undefined {
      const now = pressed(open.get(screen), id)
      if (now === undefined) open.delete(screen)
      else open.set(screen, now)
      return now
    },
  }
}
