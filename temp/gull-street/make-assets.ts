// Writes the town, the cars, the people, the pictures and every sound into public/, the same bytes each time.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeCars } from './art/car.ts'
import { dressCast } from './art/dress.ts'
import { makeTown } from './art/town.ts'
import { pictures } from './art/pictures.ts'
import { sounds } from './art/sounds.ts'

export async function makeAssets(folder = join(import.meta.dirname, 'public')) {
  mkdirSync(join(folder, 'sounds'), { recursive: true })
  mkdirSync(join(folder, 'built'), { recursive: true })
  writeFileSync(join(folder, 'built/town.bin'), makeTown().bytes)
  for (const [name, bytes] of Object.entries(makeCars())) writeFileSync(join(folder, 'built', name), bytes)
  for (const [name, make] of Object.entries(pictures)) writeFileSync(join(folder, 'built', name + '.png'), make())
  for (const [name, make] of Object.entries(sounds)) writeFileSync(join(folder, 'sounds', name + '.wav'), make())
  await dressCast(folder)
}

if (import.meta.main) await makeAssets()
