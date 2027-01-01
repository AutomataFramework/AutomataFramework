import { expect, test } from 'bun:test'
import { modelHistory } from '../../../src/lens/motion/models.ts'
import { figureOffset } from '../../../src/shaders/shared/layout.ts'

test('motion matches parts per owner only when both frames have the same draw count', () => {
  const history = modelHistory()
  function frame(...parts: [number, number][]) {
    const models = history()
    const prior = parts.map(([owner, position]) => {
      const draw = new Float32Array(figureOffset.previousClip)
      draw[figureOffset.owner] = owner
      draw[figureOffset.model] = position
      return models.remember(draw)
    })
    models.finish()
    return prior.map((model) => model[0])
  }
  expect(frame([0, 1], [9, 2], [5, 3], [9, 4])).toEqual([1, 2, 3, 4])
  expect(frame([5, 5], [9, 6], [0, 7], [9, 8])).toEqual([3, 2, 7, 4])
  expect(frame([9, 9], [5, 10])).toEqual([9, 5])
  expect(frame([9, 11], [9, 12])).toEqual([11, 12])
})
