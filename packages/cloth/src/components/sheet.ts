import { trait } from '@automataframework/core'

/** A row-major grid of springs tagged with the same panel in the figure lattice. */
export type ClothSheet = {
  panel: string
  columns: number
  rows: number
  stiffness: number
  damping: number
  wind: number
  pinned: 'top' | 'bottom' | 'left' | 'right'
}

/** Moves a panel on the drawn entity. Dimensions include the fixed edge.
 * @param params - Panel name, grid dimensions, response and pinned edge.
 */
export const clothSheet = trait('clothSheet', (): ClothSheet => ({
  panel: '',
  columns: 8,
  rows: 8,
  stiffness: 0.9,
  damping: 0.05,
  wind: 1,
  pinned: 'top',
}))
