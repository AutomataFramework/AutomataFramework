import { idShape, note, record } from './schema.ts'

/** Maps neighbouring sides or corners to matching terrain tiles. */
export type Terrain2D = {
  id: string
  label: string
  match: 'sides' | 'corners'
  /** Tile number to neighbour bits. Equal bits give variants. */
  tiles: Readonly<Record<string, number>>
}

// Clockwise from up, then clockwise from the upper right. A corner needs both adjoining sides.
export const neighbours = [
  [0, -1, 1, 0],
  [1, 0, 2, 0],
  [0, 1, 4, 0],
  [-1, 0, 8, 0],
  [1, -1, 16, 3],
  [1, 1, 32, 6],
  [-1, 1, 64, 12],
  [-1, -1, 128, 9],
] as const

export function validBits(match: Terrain2D['match'], bits: number) {
  if (match === 'sides') return bits < 16
  return neighbours.every(([, , bit, sides]) => !(bits & bit) || (bits & sides) === sides)
}

export const terrain = record({
  id: idShape,
  label: { type: 'string', minLength: 1, ...note({ label: 'Name' }) },
  match: { enum: ['sides', 'corners'], ...note({ label: 'Match' }) },
  tiles: {
    type: 'object',
    additionalProperties: {
      type: 'integer',
      minimum: 0,
      maximum: 255,
      ...note({ label: 'Neighbours', unitless: 'Bit mask' }),
    },
  },
})
