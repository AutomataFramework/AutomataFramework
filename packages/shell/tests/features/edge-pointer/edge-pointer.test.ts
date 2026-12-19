import { expect, test } from 'bun:test'
import { edgePoint2D, sidesFrom2D } from '../../../src/features/edge-pointer/edge-pointer.ts'

test('B28: a left hit lights only the left side and an unknown direction lights every side', () => {
  expect(sidesFrom2D({ x: -7, y: 0 })).toEqual({ left: 1, right: 0, top: 0, bottom: 0 })
  expect(sidesFrom2D()).toEqual({ left: 1, right: 1, top: 1, bottom: 1 })
  expect(sidesFrom2D({ x: 3, y: -4 })).toEqual({ left: 0, right: 0.6, top: 0.8, bottom: 0 })
})

test('B28: a marker stays inside or meets the safe edge along its direction', () => {
  const box = { left: 20, top: 10, width: 100, height: 60 }
  const from = { x: 40, y: 40 }
  const point = (x: number, y: number) => edgePoint2D(box, from, { x, y })
  expect(point(80, 40)).toEqual({ x: 80, y: 40, angle: 0, inside: true })
  expect(point(20, 40).inside).toBe(true)
  expect(point(200, 80)).toEqual({ x: 120, y: 60, angle: Math.atan2(40, 160), inside: false })
  expect(point(40, -100)).toEqual({ x: 40, y: 10, angle: -Math.PI / 2, inside: false })
})
