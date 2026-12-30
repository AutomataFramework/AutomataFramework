// Writes the picture and every sound into public/, the same bytes each time. `pnpm build` runs it first.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { mote } from './art/mote.ts'
import { sounds } from './art/sounds.ts'

export function makeAssets(folder = join(import.meta.dirname, 'public')) {
  const write = (path: string, body: string | Uint8Array) => {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), body)
  }
  write('images/mote.png', mote())
  for (const [name, make] of Object.entries(sounds)) write(`sounds/${name}.wav`, make())
}

if (import.meta.main) makeAssets()
