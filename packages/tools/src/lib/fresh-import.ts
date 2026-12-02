import * as nodeModule from 'node:module'
import { dirname, join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

/** Each read gets its own address, so a long-lived `automata mcp` sees a file as it is now, not as it first read it. */
let reads = 0

/**
 * Where a relative import from one of the game's own files goes: the same read as the file that imports it, so the
 * game's files are all taken fresh together. A package is reached by its name, not a relative path, and a package's
 * own files were never read fresh, so core and Koota keep their plain address and stay one copy across reads.
 */
export function freshAddress(specifier: string, parentAddress: string | undefined, resolved: string): string {
  const read = parentAddress === undefined ? null : new URL(parentAddress).searchParams.get('read')
  if (read === null || !specifier.startsWith('.') || !resolved.startsWith('file:')) return resolved
  const address = new URL(resolved)
  address.searchParams.set('read', read)
  return address.href
}

let hooked = false
/** Node keeps a module by its address; this hook (a Proxy in front of Node's loader) passes each read on to imports. */
function hookNode(): void {
  if (hooked) return
  hooked = true
  nodeModule.registerHooks({
    resolve(specifier, context, nextResolve) {
      const result = nextResolve(specifier, context)
      return {
        ...result,
        url: freshAddress(specifier, context.parentURL, result.url),
      }
    },
  })
}

/**
 * Bun keeps an imported module by its path, query or not, so the game's own files (not its packages) leave its cache
 * before each read.
 */
function forgetInBun(folder: string): void {
  const packages = join(folder, 'node_modules') + sep
  for (const path of Object.keys(require.cache))
    if (path.startsWith(folder + sep) && !path.startsWith(packages)) delete require.cache[path]
}

/**
 * Imports `file` (the game's `src/game.ts`) and every file of the game it imports, as they are on disk now, never a
 * copy the process kept from an earlier read.
 */
export async function importFresh<Module>(file: string): Promise<Module> {
  reads += 1
  if ('Bun' in globalThis) {
    forgetInBun(dirname(dirname(file)))
    return (await import(`${file}?read=${reads}`)) as Module
  }
  hookNode()
  return (await import(`${pathToFileURL(file).href}?read=${reads}`)) as Module
}
