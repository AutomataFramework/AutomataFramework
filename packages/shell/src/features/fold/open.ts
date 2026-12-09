/**
 * How a drop-down's heading says whether its rows show: `data-fold="open"` or `data-fold="closed"` on the heading.
 * The drop-down writes it; the controls strip reads it to say "Open" or "Close" (criterion 16).
 */
export type Fold = 'open' | 'closed'

/** The fold a heading's `data-fold` mark says, or undefined when the part is no heading. */
export const foldOf = (mark: string | null): Fold | undefined =>
  mark === 'open' || mark === 'closed' ? mark : undefined
