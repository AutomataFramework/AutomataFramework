// Bakes the yard with few light samples, away from public/built, for the tests and the preview.
import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { buildEnvironment, coarseBakeProfile } from '../../scripts/environment-examples.ts'

export function bakeCoarse(): string {
  const cache = join(import.meta.dirname, 'node_modules/.cache/yard')
  for (const path of ['automata.json', 'content/yard.json'])
    cpSync(join(import.meta.dirname, 'public', path), join(cache, 'public', path))
  const result = buildEnvironment(cache, 'yard', coarseBakeProfile)
  if (!result.ok) throw Error(result.problems[0]!.message)
  return join(cache, 'public/built')
}
