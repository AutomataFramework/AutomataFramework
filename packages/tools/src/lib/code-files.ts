import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

export type CodeFile = { file: string; lines: string[] }

export function sourceFiles(cwd: string, root: string): CodeFile[] {
  const result: CodeFile[] = []
  function visit(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.')) visit(path)
      if (entry.isFile() && /\.([mc]?[tj]sx?|svelte)$/.test(entry.name))
        result.push({ file: relative(cwd, path).replaceAll('\\', '/'), lines: readFileSync(path, 'utf8').split('\n') })
    }
  }
  if (existsSync(root)) visit(root)
  return result.toSorted((left, right) => (left.file < right.file ? -1 : left.file === right.file ? 0 : 1))
}
