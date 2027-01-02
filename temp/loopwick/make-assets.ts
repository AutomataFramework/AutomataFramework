// Draws every picture and writes every sound into public/, the same bytes each time. `pnpm build` runs it first.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pictures } from './art/pictures.ts'
import { sounds } from './art/sounds.ts'

export function makeAssets(folder = join(import.meta.dirname, 'public')) {
  for (const [place, ending, files] of [
    ['images', 'png', pictures],
    ['sounds', 'wav', sounds],
  ] as const) {
    mkdirSync(join(folder, place), { recursive: true })
    for (const [name, make] of Object.entries(files)) writeFileSync(join(folder, place, `${name}.${ending}`), make())
  }
}

if (import.meta.main) makeAssets()
