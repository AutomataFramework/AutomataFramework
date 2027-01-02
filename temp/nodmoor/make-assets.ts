// Writes every sound and picture into public/, the same bytes each time.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { encodePng } from '@automataframework/art'
import { castSheets } from './art/cast.ts'
import { flat } from './art/flat.ts'
import { otiSheets } from './art/oti.ts'
import { sounds } from './art/sounds.ts'
import type { Picture } from './art/sculpt.ts'

const drawn = Math.max(
  ...readdirSync(join(import.meta.dirname, 'art')).map(
    (name) => statSync(join(import.meta.dirname, 'art', name)).mtimeMs,
  ),
)
/** Sculpting takes half a minute, so a picture that is newer than every drawing stays as it is. */
const fresh = (file: string) => existsSync(file) && statSync(file).mtimeMs > drawn

export function makeAssets(folder = join(import.meta.dirname, 'public')) {
  for (const kind of ['sounds', 'pictures']) mkdirSync(join(folder, kind), { recursive: true })
  const write = (name: string, { width, height, rgba }: Picture) =>
    writeFileSync(join(folder, 'pictures', name + '.png'), encodePng(width, height, rgba))
  for (const [name, make] of Object.entries(sounds)) writeFileSync(join(folder, 'sounds', name + '.wav'), make())
  for (const [name, make] of Object.entries(flat)) write(name, make())
  for (const [name, make] of [...Object.entries(otiSheets), ...Object.entries(castSheets)]) {
    if (fresh(join(folder, 'pictures', name + '-normal.png'))) continue
    const { picture, normal, glow } = make()
    write(name, picture)
    write(name + '-normal', normal)
    if (glow) write(name + '-glow', glow)
  }
}

if (import.meta.main) makeAssets()
