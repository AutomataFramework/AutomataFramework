import { creatures } from './creatures.ts'
import { keeperSheet } from './keeper.ts'
import { scenery } from './scenery.ts'
import { tileSheets } from './tiles.ts'

/** Every picture the game lists in public/automata.json, by file name. */
export const pictures: Record<string, () => Uint8Array> = {
  ...tileSheets,
  ...creatures,
  ...scenery,
  'keeper-sheet': keeperSheet,
}
