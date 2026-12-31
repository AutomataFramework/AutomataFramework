// Writes every sound into public/, the same bytes each time.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sounds } from './art/sounds.ts'

export function makeAssets(folder = join(import.meta.dirname, 'public')) {
  mkdirSync(join(folder, 'sounds'), { recursive: true })
  for (const [name, make] of Object.entries(sounds)) writeFileSync(join(folder, 'sounds', name + '.wav'), make())
}

if (import.meta.main) makeAssets()
