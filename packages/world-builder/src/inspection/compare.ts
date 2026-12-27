import { readFileSync } from 'node:fs'
import { join } from 'node:path'

function report(folder: string) {
  try {
    const result: unknown = JSON.parse(readFileSync(join(folder, 'inspect.json'), 'utf8'))
    if (result && typeof result === 'object' && !Array.isArray(result)) return result
  } catch {
    // Report the same remedy for missing and unreadable reports.
  }
  throw new Error('Choose two inspection folders that each contain a readable inspect.json.')
}

/**
 * Compares the inspection data of two builds.
 * @param folderA - Original inspection directory.
 * @param folderB - New inspection directory.
 */
export function inspectCompare(folderA: string, folderB: string) {
  const changes: string[] = []
  function compare(path: string, before: unknown, after: unknown) {
    if (before === after) return
    if (before === undefined || after === undefined) {
      changes.push(path + (before === undefined ? ' added' : ' removed'))
    } else if (before && after && typeof before === 'object' && typeof after === 'object') {
      const left = new Map(Object.entries(before)),
        right = new Map(Object.entries(after))
      for (const key of new Set([...left.keys(), ...right.keys()]))
        compare(path ? path + '.' + key : key, left.get(key), right.get(key))
    } else if (path.split('.').at(-1) === 'picture') changes.push(path + ' changed')
    else changes.push(`${path} changed from ${JSON.stringify(before)} to ${JSON.stringify(after)}`)
  }
  compare('', report(folderA), report(folderB))
  return changes
}
