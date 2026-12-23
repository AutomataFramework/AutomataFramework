/**
 * The room for one line `height` px tall across the middle of a button's ring of `ring` px: the circle's width at the
 * line's top and bottom, inside its 2 px border, less 4 px each side.
 */
export const roomIn = (ring: number, height: number): number =>
  2 * Math.sqrt(Math.max(0, (ring / 2 - 2) ** 2 - (height / 2) ** 2)) - 8

export const compactLabel = (word: string): string => word.replace(/^. · /u, '')
