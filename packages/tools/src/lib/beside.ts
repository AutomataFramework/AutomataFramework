import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const placesFor = (cwd: string, name: string): string[] =>
  (createRequire(join(cwd, 'package.json')).resolve.paths(name) ?? []).map((folder) => join(folder, name))

/** Prefer source when running from source, and the published entry when running the installed tools. */
async function load<Module>(places: readonly string[], entry: string): Promise<Module | undefined> {
  const paths = [`dist/${entry}.js`, `src/${entry}.ts`]
  if (import.meta.url.endsWith('.ts')) paths.reverse()
  const file = places.flatMap((place) => paths.map((path) => join(place, path))).find(existsSync)
  if (file) return import(pathToFileURL(file).href)
}

/** The package installed beside the game. */
export const beside = <Module>(cwd: string, name: string, entry: string) => load<Module>(placesFor(cwd, name), entry)

/** The same, or else the one next to these tools, for a package that the plain starter needs in this repo's tests. */
export function besideOrNext<Module>(cwd: string, name: string, entry: string) {
  const next = fileURLToPath(new URL(`../../../${name.split('/').at(-1)}/`, import.meta.url))
  return load<Module>([...placesFor(cwd, name), next], entry)
}
