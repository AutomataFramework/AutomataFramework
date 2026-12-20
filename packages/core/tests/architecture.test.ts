import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

// Lowest first: a feature may import only the ones before it.
const layers = [
  'maths',
  'timers',
  'state-machine',
  'context',
  'manifest',
  'extensions',
  'content',
  'world',
  'game',
  'upgrade',
  'input',
  'episodes',
  'saves',
  'plays',
  'audio',
  'haptics',
  'popups',
  'hints',
  'cues',
  'reach',
  'rule-parameters',
  'rules',
  'commands',
  'life',
  'levels',
  'goals',
  'items',
  'skills',
  'trade',
  'stats',
  'paths-schema',
  'maps',
  'paths',
  'brains',
  'rollback',
]

test('core: every import goes down the layers', () => {
  expect(layerProblems(`${import.meta.dir}/../src`, layers)).toEqual([])
})
