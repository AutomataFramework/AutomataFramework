import { expect, test } from 'bun:test'
import type { Action } from '@automataframework/core'
import {
  type Rect,
  drawnBox,
  firstPlaces,
  gapBetween,
  pauseOf,
  shown,
} from '../../../src/features/touch-places/places.ts'
import { uncoveredBox } from '../../../src/features/uncovered-view/box.ts'

const rectangle = (left: number, top: number, right: number, bottom: number): Rect => ({ left, top, right, bottom })
const area = rectangle(0, 0, 200, 200)

for (const [shape, width, height] of [
  ['upright', 360, 640],
  ['short', 640, 212],
  ['sideways', 640, 360],
] as const) {
  for (const level of [0, 1, 2])
    test(`G1: stick and arc in ${shape} at level ${level}`, () => {
      const size = { width, height }
      const actions: Action[] = Array.from({ length: 7 }, (_, index) => ({
        id: String(index),
        keys: [],
        pad: [],
        label: 'button',
        kind: index ? 'button' : 'stick',
      }))
      const controls = firstPlaces(actions, shape, level).map((place, index) => ({
        place,
        kind: actions[index]?.kind ?? 'button',
      }))
      const pads = shown(controls, size, pauseOf(size)).map((control) => drawnBox(control, size))
      const boxes = [rectangle(0, 0, width, 60), ...pads]
      const clear = uncoveredBox(rectangle(0, 0, width, height), boxes)
      for (const box of boxes) expect(gapBetween(clear, box)).toBeGreaterThanOrEqual(8)
      expect(clear.top).toBe(68)
      if (shape === 'upright') {
        const above = rectangle(0, 68, width, Math.min(...pads.map((pad) => pad.top)) - 8)
        const beside = rectangle(0, 68, width / 2, pads[0]!.top - 8)
        expect(clear).toEqual(level === 0 ? above : beside)
      }
      if (shape === 'short')
        expect(clear).toEqual(
          rectangle((pads[0]?.right ?? 0) + 8, 68, Math.min(...pads.slice(1).map((pad) => pad.left)) - 8, height),
        )
    })
}

test('G1, G2: empty, fully covered and sub-44 runs fall back, 44 fits even beside a larger unusable run', () => {
  expect(uncoveredBox(area, [])).toEqual(area)
  expect(uncoveredBox(area, [area])).toEqual(area)
  expect(uncoveredBox(area, [rectangle(51.9, 0, 200, 200)])).toEqual(area)
  expect(uncoveredBox(area, [rectangle(52, 0, 200, 200)])).toEqual(rectangle(0, 0, 44, 200))
  expect(uncoveredBox(area, [rectangle(51, 0, 200, 200), rectangle(0, 51, 200, 200)])).toEqual(area)
  expect(uncoveredBox(area, [rectangle(51, 0, 148, 200), rectangle(140, 52, 200, 200)])).toEqual(
    rectangle(156, 0, 200, 44),
  )
})

for (const [rule, boxes, answer] of [
  ['larger area', [rectangle(80, 0, 100, 200)], rectangle(108, 0, 200, 200)],
  ['nearer centre', [rectangle(88, 0, 92, 200), rectangle(188, 0, 200, 200)], rectangle(100, 0, 180, 200)],
  ['higher', [rectangle(0, 88, 200, 112)], rectangle(0, 0, 200, 80)],
  ['further left', [rectangle(88, 0, 112, 200)], rectangle(0, 0, 80, 200)],
  ['wider', [rectangle(88, 88, 200, 200)], rectangle(0, 0, 200, 80)],
] as const)
  test(`G3: ${rule} wins in either order`, () => {
    expect(uncoveredBox(area, [...boxes])).toEqual(answer)
    expect(uncoveredBox(area, boxes.toReversed())).toEqual(answer)
  })

test('G8: median search across 20 boxes takes less than 1 ms', () => {
  const boxes = Array.from({ length: 20 }, (_, index) => {
    const left = (index * 389) % 1200
    const top = index * 31
    return rectangle(left, top, left + 52, top + 59)
  })
  const screen = rectangle(0, 0, 1280, 720)
  const samples = Array.from({ length: 1000 }, () => {
    const start = performance.now()
    const clear = uncoveredBox(screen, boxes)
    const elapsed = performance.now() - start
    expect(clear).not.toEqual(screen)
    return elapsed
  }).toSorted((first, second) => first - second)
  const median = ((samples[499] ?? Infinity) + (samples[500] ?? Infinity)) / 2
  console.log(`20 boxes, 1000 searches, median ${median.toFixed(4)} ms`)
  expect(median).toBeLessThan(1)
})
