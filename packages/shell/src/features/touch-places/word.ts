/**
 * The room for one line `height` px tall across the middle of a button's ring of `ring` px: the circle's width at the
 * line's top and bottom, inside its 2 px border, less 4 px each side.
 */
export const roomIn = (ring: number, height: number): number =>
  2 * Math.sqrt(Math.max(0, (ring / 2 - 2) ** 2 - (height / 2) ** 2)) - 8

export const initial = (word: string): string => Array.from(word)[0] ?? ''

/** What a button shows: its whole word when its line (`width` by `height` px) fits inside the ring, else its letter. */
export const shownWord = (word: string, width: number, height: number, ring: number): string =>
  width <= roomIn(ring, height) ? word : initial(word)
