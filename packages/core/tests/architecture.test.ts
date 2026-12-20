import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

// Lowest first: a feature may import only the ones before it.
const layers = [
  'maths',
  'angles',
  'world-query',
  'timers',
  'state-machine',
  'context',
  'motion',
  'manifest',
  'extensions',
  'content',
  'world',
  'game',
  'stage',
  'upgrade',
  'mouse-input',
  'input',
  'episodes',
  'saves',
  'plays',
  'audio-3d',
  'audio',
  'haptics',
  'popups',
  'hints',
  'cues',
  'reach',
  'rule-parameters',
  'rules',
  'commands',
  'rollback',
]

test('core: every import goes down the layers', () => {
  expect(layerProblems(`${import.meta.dir}/../src`, layers)).toEqual([])
})
