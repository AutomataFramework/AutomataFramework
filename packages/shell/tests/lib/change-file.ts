import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

type File = Record<string, unknown>
const kindsWithRecords: ReadonlySet<unknown> = new Set(['controls', 'credits', 'hud', 'screen'])

/** A test may add records without ids. Only format 1 allows that, and the game gives them ids when it reads the file. */
export const withoutRecordIds = (file: File): File =>
  kindsWithRecords.has(file['kind']) ? { ...file, format: 1 } : file

/** Changes one JSON file of a copied game in place: `change` gets the file and gives back what it becomes. */
export function changeFile(dir: string, path: string, change: (file: File) => unknown): void {
  const at = join(dir, path)
  const changed = change(JSON.parse(readFileSync(at, 'utf8')) as File) as File
  writeFileSync(at, JSON.stringify(withoutRecordIds(changed)))
}
