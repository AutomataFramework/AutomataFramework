// Writes every sound and copies the base figure into public/, the same bytes each time.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { automataBase } from '@automataframework/base-figures'
import { sounds } from './art/sounds.ts'
import { copyFigures } from './figure.js'

const figures = join(import.meta.dirname, '../../packages/base-figures')

export function makeAssets(folder = join(import.meta.dirname, 'public')) {
  mkdirSync(join(folder, 'sounds'), { recursive: true })
  for (const [name, make] of Object.entries(sounds)) writeFileSync(join(folder, 'sounds', name + '.wav'), make())
  copyFigures(folder, automataBase, (path: string) => join(figures, path))
}

if (import.meta.main) makeAssets()
