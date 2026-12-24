// The content files of the repository, by kind.
import { readFileSync } from 'node:fs'
import { contentValue, kind } from '@automataframework/core'
import { contentKinds } from './content-kinds.ts'
import { contentSamples } from './content-samples.ts'
import { older } from './older-content.ts'
import { tracked } from './tracked-files.ts'

/** A file's text. A starter has a mark where a new game puts its id. */
export const text = (path: string) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n').replace('__ID__', 'starter')
export const kindOf = (name: string) => {
  const found = contentKinds[name]!
  return 'schema' in found ? found : kind({ name, format: 1, path: 'content/{id}.json', schema: found })
}

export const contentIn = (paths: readonly string[]) =>
  paths.flatMap((path) => {
    const file = JSON.parse(text(path)) as { kind?: unknown } | null
    const name = String(path.endsWith('public/automata.json') ? 'manifest' : file?.kind)
    return Object.hasOwn(contentKinds, name) ? [{ path, name, file }] : []
  })

// The package that draws a look checks a manifest with look settings, so the manifest's own kind does not read it.
const found = contentIn(tracked).filter(({ file }) => typeof (file as { look3D?: unknown }).look3D !== 'object')
/** Valid files of a kind, with at least one for each kind. */
export function filesOf(name: string): unknown[] {
  const upgraded = older[name] && contentValue(kindOf(name), { format: 1, id: 'one', kind: name, ...older[name][0] })
  const files = [...found.filter((one) => one.name === name).map(({ file }) => file), contentSamples[name], upgraded]
  return files.filter((file) => file !== undefined)
}
