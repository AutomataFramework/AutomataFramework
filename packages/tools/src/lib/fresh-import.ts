import { pathToFileURL } from 'node:url'

/** Each read gets its own address, so a long-lived `automata mcp` sees a file as it is now, not as it first read it. */
let reads = 0

/** Imports `file` as it is on disk now, never a copy the process kept from an earlier read. */
export async function importFresh<Module>(file: string): Promise<Module> {
  reads += 1
  // Bun drops the query from a file: address (and keeps the old module), so Bun is given the plain path.
  const address = 'Bun' in globalThis ? file : pathToFileURL(file).href
  return (await import(`${address}?read=${reads}`)) as Module
}
