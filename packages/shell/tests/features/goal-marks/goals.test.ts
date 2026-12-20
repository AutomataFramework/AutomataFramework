import { expect, test } from 'bun:test'
import { goalMarks } from '../../../src/features/goal-marks/goals.ts'

test('a hidden goal inside the letterboxed page points to the safe edge', () => {
  const bounds = { left: 0, top: 0, right: 800, bottom: 400 }
  const goal = { x: 420, y: 200 }
  const marks = goalMarks(
    [{ kind: 'goal', position2D: goal }],
    undefined,
    bounds,
    800,
    400,
    {
      view: () => ({
        scale: 1,
        canvas: { left: 100, top: 0 },
        view: { left: 0, top: 0 },
        uncovered: { left: 0, top: 0, right: 600, bottom: 400 },
      }),
      toPage: (place) => ({ x: 100 + place.x, y: place.y, visible: place !== goal }),
    },
    [],
  )
  expect(marks).toEqual([{ x: 672, y: 200, inside: false, angle: 0 }])
})
