import { expect, test } from 'bun:test'
import {
  buttonPx,
  firstPlaces,
  moved,
  placesFor,
  resized,
  stickPush,
  stickPx,
  touchActions,
} from '../../../src/features/touch-controls/layout.ts'
import { touchSizes } from '../../../src/features/settings/settings.ts'

const action = (id: string, kind: 'button' | 'stick') => ({ id, label: id, kind, keys: [], pad: [] })

test('one stick and at most four buttons get an on-screen control', () => {
  const actions = [
    action('a', 'button'),
    action('m', 'stick'),
    action('n', 'stick'),
    ...'bcdef'.split('').map((id) => action(id, 'button')),
  ]
  expect(touchActions(actions).map((a) => a.id)).toEqual(['m', 'a', 'b', 'c', 'd'])
})

test('every control stays at least 44 by 44 at its smallest size', () => {
  const smallest = Math.min(...touchSizes)
  expect(stickPx * smallest).toBeGreaterThanOrEqual(44)
  expect(buttonPx * smallest).toBeGreaterThanOrEqual(44)
})

test('moving keeps a control on the stage; resizing stops at each end', () => {
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, -0.3, 1.4)).toEqual({ x: 0, y: 1, size: 1 })
  expect(resized({ x: 0, y: 0, size: 1.5 }, 1).size).toBe(1.5)
  expect(resized({ x: 0, y: 0, size: 0.75 }, -1).size).toBe(0.75)
  expect(resized({ x: 0, y: 0, size: 1 }, 1).size).toBe(1.25)
})

test('kept places are used only when there is one for each control', () => {
  const actions = [action('m', 'stick'), action('a', 'button')]
  expect(placesFor(actions, [])).toEqual(firstPlaces(actions))
  const kept = [
    { x: 0.1, y: 0.1, size: 1 },
    { x: 0.9, y: 0.9, size: 1.5 },
  ]
  expect(placesFor(actions, kept)).toBe(kept)
})

test('a stick reads nothing near its middle and at most a full push at its edge', () => {
  expect(stickPush(2, 0, 50)).toEqual([0, 0])
  expect(stickPush(25, 0, 50)).toEqual([0.5, 0])
  const [x, y] = stickPush(100, 100, 50)
  expect(Math.hypot(x, y)).toBeCloseTo(1)
})

// The box a control is drawn in, as `TouchControls.svelte` places it: its middle at its share of the box, kept whole
// inside the box.
function drawn(kind: string, place: { x: number; y: number; size: number }, width: number, height: number) {
  const px = (kind === 'stick' ? stickPx : buttonPx) * place.size
  const middle = (share: number, across: number) => Math.min(across - px / 2, Math.max(px / 2, share * across))
  const [x, y] = [middle(place.x, width), middle(place.y, height)]
  return { left: x - px / 2, top: y - px / 2, right: x + px / 2, bottom: y + px / 2 }
}
type Drawn = ReturnType<typeof drawn>
const gapBetween = (a: Drawn, b: Drawn): number =>
  Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)

test('first places never overlap: at least 8 px between any two controls, at every box and size (4-o)', () => {
  const boxes = [
    [360, 640],
    [667, 375],
    [768, 1024],
    [1280, 720],
  ] as const
  const found: string[] = []
  for (let buttons = 1; buttons <= 4; buttons += 1) {
    const actions = [
      action('move', 'stick'),
      ...'abcd'
        .slice(0, buttons)
        .split('')
        .map((id) => action(id, 'button')),
    ]
    for (const [width, height] of boxes)
      for (const size of touchSizes) {
        const boxesDrawn = firstPlaces(actions).map((place, at) =>
          drawn(actions[at]?.kind ?? 'button', { ...place, size }, width, height),
        )
        for (let one = 0; one < boxesDrawn.length; one += 1)
          for (let other = one + 1; other < boxesDrawn.length; other += 1) {
            const gap = gapBetween(boxesDrawn[one] as Drawn, boxesDrawn[other] as Drawn)
            if (gap < 8)
              found.push(`${buttons} buttons, ${width} by ${height}, size ${size}: ${one} and ${other}, ${gap}`)
          }
      }
  }
  expect(found).toEqual([])
})

test('a control moved in the editor sits on the grid: every 4% of the stage', () => {
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, 0.51, 0.49)).toEqual({ x: 0.52, y: 0.48, size: 1 })
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, 0.13, 0.999)).toEqual({ x: 0.12, y: 1, size: 1 })
})
