import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { modelProblems } from '../../../src/check-models/models.ts'
import { templateGame } from '../../lib/tools.ts'

test.each(['figure3D', 'scene3D', 'pose3D', 'clip3D'])('%s needs the 3D package beside the game', async (kind) => {
  const dir = templateGame()
  const manifest = JSON.parse(readFileSync(join(dir, 'public/automata.json'), 'utf8'))
  manifest.content = [{ kind, id: 'hero', path: 'content/hero.json' }]
  expect(await modelProblems(dir, manifest, () => 7)).toEqual([
    {
      file: 'automata.json',
      line: 7,
      message: 'This game lists a ' + kind + ' file.',
      fix: 'Add @automataframework/3d beside the game.',
    },
  ])
})
