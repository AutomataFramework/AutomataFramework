import { expect, test } from 'bun:test'
import { layerProblems } from '../../../tests/lib/layers.ts'

test('2d: every import goes down the layers: frame-count, renderer, sprites, shapes, text, draw, stage, run', () => {
  expect(
    layerProblems(`${import.meta.dir}/../src`, [
      'frame-count',
      'renderer',
      'sprites',
      'shapes',
      'text',
      'draw',
      'stage',
      'run',
    ]),
  ).toEqual([])
})
