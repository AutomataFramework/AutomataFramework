// Writes every sound and picture into public/, the same bytes each time.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { encodePng } from '@automataframework/art'
import { pictures } from './art/pictures.ts'
import { sounds } from './art/sounds.ts'

export function makeAssets(folder = join(import.meta.dirname, 'public')) {
  for (const kind of ['sounds', 'pictures']) mkdirSync(join(folder, kind), { recursive: true })
  for (const [name, make] of Object.entries(sounds)) writeFileSync(join(folder, 'sounds', name + '.wav'), make())
  for (const [name, make] of Object.entries(pictures)) {
    const { width, height, rgba } = make()
    writeFileSync(join(folder, 'pictures', name + '.png'), encodePng(width, height, rgba))
  }
}

if (import.meta.main) makeAssets()
