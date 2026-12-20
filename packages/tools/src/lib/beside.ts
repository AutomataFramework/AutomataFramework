import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** Prefer source when running from source, and the published entry when running the installed tools. */
export async function beside<Module>(cwd: string, name: string, entry: string): Promise<Module | undefined> {
  const folders = createRequire(join(cwd, 'package.json')).resolve.paths(name) ?? []
  const paths = [`dist/${entry}.js`, `src/${entry}.ts`]
  if (import.meta.url.endsWith('.ts')) paths.reverse()
  const file = folders.flatMap((folder) => paths.map((path) => join(folder, name, path))).find(existsSync)
  if (file) return import(pathToFileURL(file).href)
}
