import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

// Lowest first: a feature may import only the ones before it.
const layers = [
  'content',
  'world',
  'context',
  'game',
  'upgrade',
  'input',
  'episodes',
  'saves',
  'plays',
  'audio',
  'cues',
  'cutscenes',
  'camera',
  'stage',
]

test('core: every import goes down the layers', () => {
  expect(layerProblems(`${import.meta.dir}/../src`, layers)).toEqual([])
})
