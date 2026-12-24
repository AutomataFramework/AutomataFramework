import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { type ContentFiles, type Json, kindOf, writeContent } from '@automataframework/core'
import { diskPath, type Project } from '../export/read-project.ts'

/** A file on disk that an edit would write over without having read it. It is not listed, or it has a mistake. */
export const unreadFile = (cwd: string, before: ContentFiles, after: ContentFiles): string | undefined =>
  [...after.keys()].find((key) => !before.has(key) && existsSync(join(cwd, diskPath(key))))

/**
 * Writes the files that differ and names them. The manifest goes last of these, so it never lists a file that is not
 * there yet, and files that are gone go after it.
 */
export function writeProject(
  cwd: string,
  { files, kinds }: Project,
  after: ContentFiles,
  rewrite: ReadonlySet<string> = new Set(),
): string[] {
  /** Nothing for a file whose kind is not known. An edit can remove such a file or give it a kind, and never keeps it. */
  function textOf(key: string, value: Json): string | undefined {
    const kind = kindOf(key, value, kinds)
    return kind && writeContent(kind, value)
  }
  const changed = [...new Set([...files.keys(), ...after.keys()])].filter((key) => {
    const [old, value] = [files.get(key), after.get(key)]
    if (rewrite.has(key) || old === undefined || value === undefined) return true
    return old !== value && textOf(key, old) !== textOf(key, value)
  })
  const order = (key: string) => (after.has(key) ? Number(key === 'automata.json') : 2)
  for (const key of changed.toSorted((a, b) => order(a) - order(b))) {
    const path = join(cwd, diskPath(key))
    const value = after.get(key)
    if (value === undefined) rmSync(path)
    else {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, textOf(key, value)!)
    }
  }
  return changed.toSorted()
}
