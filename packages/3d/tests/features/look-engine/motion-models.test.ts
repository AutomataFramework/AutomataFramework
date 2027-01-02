import { expect, test } from 'bun:test'
import { modelHistory } from '../../../src/lens/motion/models.ts'
import { figureOffset, figureRows, uniformRow } from '../../../src/shaders/shared/layout.ts'

test('motion matches parts per owner only when both frames have the same draw count', () => {
  const history = modelHistory()
  function frame(...parts: [number, number][]) {
    const models = history()
    const prior = parts.map(([owner, position]) => {
      const draw = new Float32Array(figureOffset.previousClip)
      draw[figureOffset.owner] = owner
      draw[figureOffset.model] = position
      models.remember(draw)
      return draw
    })
    models.finish()
    return prior.map((draw) => draw[figureRows.normals.w])
  }
  expect(frame([0, 1], [9, 2], [5, 3], [9, 4])).toEqual([1, 2, 3, 4])
  expect(frame([5, 5], [9, 6], [0, 7], [9, 8])).toEqual([3, 2, 7, 4])
  expect(frame([9, 9], [5, 10])).toEqual([9, 5])
  expect(frame([9, 11], [9, 12])).toEqual([11, 12])
})

test('mesh history keeps the previous affine transform without overwriting lighting or the current model', () => {
  const history = modelHistory()
  const draw = new Float32Array(figureOffset.previousClip).fill(42)
  draw.set([1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0, 10, 11, 12, 1], figureOffset.model)
  const first = history()
  first.remember(draw)
  first.finish()
  const next = new Float32Array(draw.length).fill(42)
  const second = history()
  second.remember(next)
  second.finish()
  const expected = new Float32Array(draw.length).fill(42)
  for (let index = 0; index < 9; index++) {
    const start = index < 3 ? figureRows.normals.index : figureRows.probeLobes.index - 3
    expected[uniformRow(start + index).w] = index + 1
  }
  expected.set([10, 11, 12, 1], figureOffset.splatSettings)
  expect(next).toEqual(expected)
})
