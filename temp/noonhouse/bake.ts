// Bakes the house with few light samples, away from public/built, for the tests and the preview.
import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { buildEnvironment, coarseBakeProfile } from '../../scripts/environment-examples.ts'

export function bakeCoarse(): string {
  const cache = join(import.meta.dirname, 'node_modules/.cache/house')
  for (const path of ['automata.json', 'content/house.json'])
    cpSync(join(import.meta.dirname, 'public', path), join(cache, 'public', path))
  const result = buildEnvironment(cache, 'house', coarseBakeProfile)
  if (!result.ok) throw Error(result.problems[0]!.message)
  return join(cache, 'public/built')
}
