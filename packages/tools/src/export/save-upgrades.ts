import { readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative } from 'node:path'
import { parseJson, upgradeFiles } from '@automataframework/core'
import type { KindMap } from '../check-models/read-model.ts'

/**
 * Saves a game's older files in the newest formats and gives each file its uid. A file that cannot be read stays as it
 * is, and the check says why. The answer is whether a file changed.
 */
export function saveUpgrades(cwd: string, kinds: KindMap, say: (line: string) => void): boolean {
  const folder = join(cwd, 'public')
  function read(path: string): unknown {
    try {
      const parsed = parseJson(readFileSync(join(folder, path), 'utf8'))
      return parsed.ok ? parsed.value : undefined
    } catch {
      return undefined
    }
  }
  const manifest = read('automata.json') as { content?: unknown } | null | undefined
  const files: Record<string, unknown> = { 'automata.json': manifest }
  for (const row of Array.isArray(manifest?.content) ? manifest.content : []) {
    const path: unknown = row?.path
    if (typeof path !== 'string') continue
    const inside = relative(folder, join(folder, path))
    if (!inside.startsWith('..') && !isAbsolute(inside)) files[path] = read(path)
  }
  const changed = Object.entries(upgradeFiles(files, kinds))
  for (const [path, file] of changed) {
    writeFileSync(join(folder, path), JSON.stringify(file, null, 2) + '\n')
    say(`Saved public/${path} in the newest format.`)
  }
  return changed.length > 0
}
