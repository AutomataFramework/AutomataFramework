// Writes the walkable streets into public/content/streets.json from the plan in src/town.ts. Run it after a change there.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cell, spots, streets } from './src/town.ts'

const places = Object.entries(spots).map(([id, at]) => ({ id, cell: at }))
export const streetsFile = {
  format: 2,
  id: 'streets',
  kind: 'paths',
  grid: { cellSize: cell, diagonals: false, rows: streets },
  places,
}

if (import.meta.main)
  writeFileSync(join(import.meta.dirname, 'public/content/streets.json'), JSON.stringify(streetsFile, null, 2))
