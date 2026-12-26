import { resolve, sep } from 'node:path'
import { extensionFolder } from './discover.ts'

export function extensionPlugin(cwd: string, source: string, stripped: readonly string[] = []) {
  const index = resolve(cwd, 'extensions', 'index.ts')
  const blocked = stripped.map((key) => resolve(extensionFolder(cwd, key)) + sep)
  return {
    name: 'automata-extensions',
    enforce: 'pre',
    load(id: string) {
      const file = resolve(id.split('?')[0]!)
      if (file === index) return source
      if (blocked.some((root) => file.startsWith(root)))
        throw Error('Import stripped extension code through extensions/index.ts.')
      return null
    },
  }
}
