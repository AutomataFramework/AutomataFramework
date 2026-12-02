import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

test('3d: every import goes down the layers: renderer, gltf, draw, camera, stage, run', () => {
  expect(layerProblems(`${import.meta.dir}/../src`, ['renderer', 'gltf', 'draw', 'camera', 'stage', 'run'])).toEqual([])
})
