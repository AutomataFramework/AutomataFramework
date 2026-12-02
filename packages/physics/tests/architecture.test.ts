import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

test('physics: every import goes down the layers: world, query', () => {
  expect(layerProblems(`${import.meta.dir}/../src`, ['world', 'query'])).toEqual([])
})
