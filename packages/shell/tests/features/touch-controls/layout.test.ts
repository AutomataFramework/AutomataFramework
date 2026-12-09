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

test('first places: 8 px or more between any two, from the box edges and the pause button, at every box and size (4-o)', () => {
  // Upright and sideways boxes, from a small phone to a computer; the pause button is the top right 64 by 68 px.
  const boxes = [
    [360, 640, true],
    [390, 844, true],
    [768, 1024, true],
    [667, 375, false],
    [640, 360, false],
    [1024, 768, false],
    [1280, 720, false],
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
    for (const [width, height, upright] of boxes)
      for (const size of touchSizes) {
        const drawnBoxes = firstPlaces(actions, upright).map((place, at) =>
          drawn(actions[at]?.kind ?? 'button', { ...place, size }, width, height),
        )
        const pause = { left: width - 64, top: 0, right: width, bottom: 68 }
        const at = `${buttons} buttons, ${width} by ${height}, size ${size}`
        drawnBoxes.forEach((one, index) => {
          const edge = Math.min(one.left, one.top, width - one.right, height - one.bottom)
          if (edge < 8) found.push(`${at}: ${index} is ${edge} px from an edge`)
          if (index > 0 && gapBetween(one, pause) < 8) found.push(`${at}: ${index} by the pause button`)
          for (const other of drawnBoxes.slice(index + 1)) {
            const gap = gapBetween(one, other)
            if (gap < 8) found.push(`${at}: ${index} and ${drawnBoxes.indexOf(other)}, ${gap}`)
          }
        })
      }
  }
  expect(found).toEqual([])
})

test('upright, Jump and Run start below the layout editor panel (its top two thirds) at the first size', () => {
  const actions = [action('move', 'stick'), action('jump', 'button'), action('run', 'button')]
  for (const [width, height] of [
    [360, 640],
    [768, 1024],
  ] as const) {
    const [, jump, run] = firstPlaces(actions, true).map((place, at) =>
      drawn(actions[at]?.kind ?? 'button', place, width, height),
    )
    // The middle of each, where a finger presses it, is clear of the panel.
    expect(((jump?.top ?? 0) + (jump?.bottom ?? 0)) / 2).toBeGreaterThan(height * 0.66 + 8)
    expect(((run?.top ?? 0) + (run?.bottom ?? 0)) / 2).toBeGreaterThan(height * 0.66 + 8)
  }
})

test('a control moved in the editor sits on the grid: every 4% of the stage', () => {
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, 0.51, 0.49)).toEqual({ x: 0.52, y: 0.48, size: 1 })
  expect(moved({ x: 0.5, y: 0.5, size: 1 }, 0.13, 0.999)).toEqual({ x: 0.12, y: 1, size: 1 })
})
