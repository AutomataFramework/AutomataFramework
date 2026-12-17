import { expect, test } from 'bun:test'
import { hitBoxes } from '../../../src/features/hint-markers/markers.ts'

const picture = { left: 0, top: 0, right: 360, bottom: 463 }
for (const distance of [39.1, 43.3, 44, 56])
  test(`touch targets ${distance} px apart keep their full width in either order`, () => {
    const [right, left] = hitBoxes(
      [
        { x: 180 + distance, y: 100 },
        { x: 180, y: 100 },
      ],
      44,
      picture,
    )
    expect(left!.right - left!.left).toBeCloseTo(44)
    expect(right!.right - right!.left).toBeCloseTo(44)
    expect(left!.right).toBeLessThanOrEqual(right!.left)
    expect(left!.right).toBeCloseTo(180 + Math.min(22, distance / 2))
  })

test('a row of three close targets stays disjoint and on screen at the left edge', () => {
  const boxes = hitBoxes(
    [22, 40, 58].map((x) => ({ x, y: 120 })),
    44,
    picture,
  )
  expect(boxes.map(({ left, right }) => [left, right])).toEqual([
    [0, 44],
    [44, 88],
    [88, 132],
  ])
})

test('two targets one above the other split at their horizontal midline', () => {
  const boxes = hitBoxes(
    [
      { x: 70, y: 90 },
      { x: 70, y: 130 },
    ],
    44,
    picture,
  )
  expect(boxes.map(({ top, bottom }) => [top, bottom])).toEqual([
    [66, 110],
    [110, 154],
  ])
})
