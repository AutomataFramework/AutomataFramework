import { cpSync } from 'node:fs'
import { join } from 'node:path'

const shared = join(import.meta.dirname, '../../shared/')

export function copyScreens(folder: string) {
  cpSync(join(shared, 'screens'), join(folder, 'public/screens'), { recursive: true, force: false })
}

export function copyShared(folder: string) {
  copyScreens(folder)
  for (const place of ['.agents', '.claude'])
    cpSync(join(shared, 'skills'), join(folder, place, 'skills'), { recursive: true, force: false })
}
