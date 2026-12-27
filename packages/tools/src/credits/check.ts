import { readFileSync } from 'node:fs'
import type { Manifest, Problem } from '@automataframework/core'
import { local } from '../lib/asset-settings.ts'
import { modelCredit } from './credits.ts'

export function creditProblems(cwd: string, manifest: Manifest): Problem[] {
  const problems: Problem[] = []
  for (const { kind, path } of manifest.assets) {
    if (kind !== 'model3D') continue
    try {
      modelCredit(readFileSync(local(cwd, path)))
    } catch (error) {
      problems.push({
        file: 'public/' + path,
        line: 1,
        message: 'Check the clip credit. ' + (error instanceof Error && !('code' in error) ? error.message : ''),
        fix: 'Correct the credit and import the clip again.',
      })
    }
  }
  return problems
}
