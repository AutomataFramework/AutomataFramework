import { realpathSync } from 'node:fs'
import * as nodeModule from 'node:module'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** Each read gets its own address, so a long-lived `automata mcp` sees a file as it is now, not as it first read it. */
let reads = 0

/**
 * The game folder being read now, as its real path (the resolvers give real paths, and a Mac's temporary folder is a
 * link); only its own files, outside its `node_modules`, are read fresh. One process reads one game, from its working
 * folder, so one shared value is enough.
 */
let gameFolder = ''

/** Whether `path` is one of the game's own files: inside `folder`, and not in its `node_modules`. */
const ownFile = (path: string, folder: string): boolean =>
  folder !== '' && path.startsWith(folder + sep) && !path.startsWith(join(folder, 'node_modules') + sep)

/**
 * Where a relative import from one of the game's own files goes: the same read as the file that imports it, so the
 * game's files are all taken fresh together. A package, reached by its name or by a path into `node_modules`, and any
 * file outside the game's folder keep their plain address, so core and Koota stay one copy across reads.
 */
export function freshAddress(
  specifier: string,
  parentAddress: string | undefined,
  resolved: string,
  folder: string,
): string {
  const read = parentAddress === undefined ? null : new URL(parentAddress).searchParams.get('read')
  if (read === null || !specifier.startsWith('.') || !resolved.startsWith('file:')) return resolved
  const address = new URL(resolved)
  if (!ownFile(fileURLToPath(address), folder)) return resolved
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
        url: freshAddress(specifier, context.parentURL, result.url, gameFolder),
      }
    },
  })
}

/** The tools' own package folder: never forgotten, so a game folder that holds the tools keeps them as one copy. */
const toolsFolder = fileURLToPath(new URL('../..', import.meta.url)).replace(/[\\/]$/, '')

/** Whether Bun should forget `path` before a read: one of the game's own files, and not one of the tools' own. */
export const forgetsOnBun = (path: string, folder: string, tools = toolsFolder): boolean =>
  ownFile(path, folder) && !path.startsWith(tools + sep)

/**
 * Bun keeps an imported module by its path, query or not, so the game's own files (not its packages) leave its cache
 * before each read.
 */
function forgetInBun(folder: string): void {
  for (const path of Object.keys(require.cache)) if (forgetsOnBun(path, folder)) delete require.cache[path]
}

/**
 * Imports `file` (the game's `src/game.ts`) and every file of the game it imports, as they are on disk now, never a
 * copy the process kept from an earlier read.
 */
export async function importFresh<Module>(file: string, folder = dirname(dirname(file))): Promise<Module> {
  reads += 1
  gameFolder = realpathSync(folder)
  if ('Bun' in globalThis) {
    forgetInBun(gameFolder)
    return (await import(`${file}?read=${reads}`)) as Module
  }
  hookNode()
  return (await import(`${pathToFileURL(file).href}?read=${reads}`)) as Module
}
