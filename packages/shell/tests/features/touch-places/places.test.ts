import { expect, test } from 'bun:test'
import { distance2D } from '@automataframework/core'
import { touchSizes } from '../../../src/features/settings/settings.ts'
import {
  type Box,
  type BoxShape,
  type Placed,
  buttonPx,
  drawnBox,
  firstPlaces,
  gapBetween,
  grown,
  moved,
  pauseOf,
  placesFor,
  pxOf,
  resized,
  roomBetween,
  shown,
  stickPx,
  thumbRoom,
  touchActions,
} from '../../../src/features/touch-places/places.ts'

const action = (id: string, kind: 'button' | 'stick') => ({ id, label: id, kind, keys: [], pad: [] })
const withButtons = (count: number) => [
  action('move', 'stick'),
  ...'abcdef'
    .slice(0, count)
    .split('')
    .map((id) => action(id, 'button')),
]
const placed = (actions: ReturnType<typeof withButtons>, shape: BoxShape): Placed[] =>
  firstPlaces(actions, shape).map((place, at) => ({ kind: actions[at]?.kind ?? 'button', place }))

test('one stick and at most six buttons get an on-screen control', () => {
  const actions = [
    action('a', 'button'),
    action('m', 'stick'),
    action('n', 'stick'),
    ...'bcdefgh'.split('').map((id) => action(id, 'button')),
  ]
  expect(touchActions(actions).map((a) => a.id)).toEqual(['m', 'a', 'b', 'c', 'd', 'e', 'f'])
})

test('every control stays at least 44 by 44 at its smallest size', () => {
  const smallest = Math.min(...touchSizes)
  expect(stickPx * smallest).toBeGreaterThanOrEqual(44)
  expect(buttonPx * smallest).toBeGreaterThanOrEqual(44)
})

test('a place is measured from a bottom corner: a wider box does not pull it away from the thumb (criterion 10)', () => {
  const [stick, main] = placed(withButtons(1), 'sideways')
  for (const box of [
    { width: 640, height: 360 },
    { width: 686, height: 339 },
    { width: 1680, height: 720 },
  ]) {
    const left = drawnBox(stick as Placed, box)
    const right = drawnBox(main as Placed, box)
    expect([(left.left + left.right) / 2, box.height - (left.top + left.bottom) / 2]).toEqual([76, 76])
    expect([box.width - (right.left + right.right) / 2, box.height - (right.top + right.bottom) / 2]).toEqual([62, 62])
  }
})

test('a control is drawn whole inside the box; a place too far in is held at the edge', () => {
  const box = { width: 300, height: 200 }
  const rect = drawnBox({ kind: 'button', place: { from: 'right', across: 500, up: 0, size: 1 } }, box)
  expect(rect).toEqual({ left: 0, top: 120, right: 80, bottom: 200 })
})

test('in a box smaller than the control, it hugs the top left corner and hangs off the far sides (a choice)', () => {
  const rect = drawnBox(
    { kind: 'button', place: { from: 'right', across: 30, up: 30, size: 1 } },
    { width: 60, height: 60 },
  )
  expect(rect).toEqual({ left: 0, top: 0, right: 80, bottom: 80 })
})

test('moving snaps to an 8 px grid from the corner; past the middle it is a control of the other side (criterion 16)', () => {
  const box = { width: 640, height: 360 }
  const place = { from: 'left' as const, across: 76, up: 76, size: 1 }
  expect(moved(place, 101, 283, box)).toEqual({ from: 'left', across: 104, up: 80, size: 1 })
  expect(moved(place, 500, 300, box)).toEqual({ from: 'right', across: 144, up: 64, size: 1 })
  expect(moved(place, -40, 400, box)).toEqual({ from: 'left', across: 0, up: 0, size: 1 })
})

test('resizing stops at each end and moves nothing', () => {
  const place = { from: 'right' as const, across: 62, up: 51, size: 1 }
  expect(resized({ ...place, size: 1.5 }, 1).size).toBe(1.5)
  expect(resized({ ...place, size: 0.75 }, -1).size).toBe(0.75)
  expect(resized(place, 1)).toEqual({ ...place, size: 1.25 })
})

test('kept places are used only when there is one for each control', () => {
  const actions = withButtons(1)
  expect(placesFor(actions, [])).toEqual(firstPlaces(actions))
  const kept = [
    { from: 'left' as const, across: 10, up: 10, size: 1 },
    { from: 'right' as const, across: 90, up: 90, size: 1.5 },
  ]
  expect(placesFor(actions, kept)).toBe(kept)
  // A kept layout stays where it was kept, in a short box or an upright one too.
  expect(placesFor(actions, kept, 'short')).toBe(kept)
  expect(placesFor(actions, kept, 'upright')).toBe(kept)
  expect(placesFor(actions, [], 'short')).toEqual(firstPlaces(actions, 'short'))
})

const sizes = (count: number, shape: BoxShape) => firstPlaces(withButtons(count), shape).map((one) => one.size)

test('first places: the main button is size 1 and the others 0.75, even with two; the short box stick is smaller (arc mockup)', () => {
  expect(sizes(2, 'sideways')).toEqual([1, 1, 0.75])
  expect(sizes(6, 'sideways')).toEqual([1, 1, 0.75, 0.75, 0.75, 0.75, 0.75])
  expect(sizes(3, 'short')).toEqual([0.75, 1, 0.75, 0.75])
  expect(buttonPx * 0.75).toBeGreaterThan(44)
  for (const shape of ['upright', 'sideways', 'short'] as const) {
    const [stick, ...buttons] = firstPlaces(withButtons(6), shape)
    expect(stick?.from).toBe('left')
    expect(buttons.every((one) => one.from === 'right')).toBe(true)
  }
})

test('grown moves every size by the levels asked and every distance by how much the smallest control grew', () => {
  const places = firstPlaces(withButtons(3), 'sideways')
  const [stick, main, second] = grown(places, 2)
  expect([stick?.size, main?.size, second?.size]).toEqual([1.5, 1.5, 1.25])
  // The small buttons grew most, 0.75 to 1.25: every distance grows that much, so the arc keeps its gaps.
  expect(main?.across).toBeCloseTo((62 * 1.25) / 0.75)
  expect(main?.up).toBeCloseTo((62 * 1.25) / 0.75)
  // Down again undoes up exactly: a layout asked bigger, then shown smaller to fit, is never below its first places.
  for (const levels of [1, 2])
    for (const [at, place] of grown(grown(places, levels), -levels).entries()) {
      expect(place.size).toBe(places[at]?.size ?? 0)
      expect([place.across, place.up].map((n) => Math.round(n * 1000) / 1000)).toEqual([
        places[at]?.across ?? 0,
        places[at]?.up ?? 0,
      ])
    }
  expect(grown(places, -1).map((one) => one.size)).toEqual([0.75, 0.75, 0.75, 0.75])
  // A smaller step where the small buttons are already smallest keeps every distance: none of them moves closer.
  expect(grown(places, -1).map((one) => [one.across, one.up])).toEqual(places.map((one) => [one.across, one.up]))
  expect(grown(grown(places, 5), 0).map((one) => one.size)).toEqual([1.5, 1.5, 1.5, 1.5])
})

test('thumbRoom is the room up to the highest control, and 8 px more (criterion 14)', () => {
  const box = { width: 360, height: 640 }
  expect(thumbRoom([], box)).toBe(0)
  const controls = placed(withButtons(2), 'upright')
  // The stick is the highest: its middle is 76 px up and it is 104 px across, so its top is 128 px up.
  expect(thumbRoom(controls, box)).toBe(136)
  expect(thumbRoom([{ kind: 'button', place: { from: 'right', across: 62, up: 900, size: 1 } }], box)).toBe(640)
})

// Upright and sideways safe boxes, from a small phone to a computer, the safe boxes of the mockup's notch phone
// (780 by 360 less its insets is 686 by 339; 360 by 780 upright is 360 by 699), and short ones: an example's frame
// on a sideways small phone is 640 by 212.
const boxes: [number, number, BoxShape][] = [
  [360, 640, 'upright'],
  [360, 699, 'upright'],
  [390, 844, 'upright'],
  [768, 1024, 'sideways'], // a tablet held upright draws the sideways arc: it has the room,
  [667, 375, 'sideways'],
  [640, 360, 'sideways'],
  [780, 339, 'sideways'],
  [686, 339, 'sideways'],
  [1024, 768, 'sideways'],
  [1280, 720, 'sideways'],
  [1680, 720, 'sideways'],
  [640, 212, 'short'],
  [760, 240, 'short'],
  [700, 260, 'short'],
]

/** What is wrong with a drawn layout: two controls, an edge or the pause button nearer than 8 px, or one under 44. */
function faults(controls: Placed[], box: Box, at: string, edges = true): string[] {
  const found: string[] = []
  const rects = controls.map((control) => drawnBox(control, box))
  const pause = pauseOf(box)
  rects.forEach((one, index) => {
    const edge = Math.min(one.left, one.top, box.width - one.right, box.height - one.bottom)
    if (edges && edge < 8) found.push(`${at}: ${index} is ${edge} px from an edge`)
    if (gapBetween(one, pause) < 8) found.push(`${at}: ${index} by the pause button`)
    if (pxOf(controls[index] as Placed) < 44) found.push(`${at}: ${index} under 44 px`)
    // Controls are round, so the room between two is measured between their circles (the arc mockup).
    for (const [other, rect] of rects.entries())
      if (other > index && roomBetween(one, rect) < 8)
        found.push(`${at}: ${index} and ${other}, ${roomBetween(one, rect)}`)
  })
  return found
}

test('first places: 8 px or more between any two, from the box edges and the pause button, one to six buttons (criterion 12)', () => {
  const found: string[] = []
  for (let buttons = 1; buttons <= 6; buttons += 1)
    for (const [width, height, shape] of boxes)
      found.push(...faults(placed(withButtons(buttons), shape), { width, height }, `${buttons}, ${width} by ${height}`))
  expect(found).toEqual([])
})

test('the arc drawn at every size fits every box of its shape: 8 px from edges, Pause and each other (bigger-size mockup)', () => {
  const found: string[] = []
  for (let buttons = 1; buttons <= 6; buttons += 1)
    for (const [width, height, shape] of boxes)
      for (const level of [0, 1, 2]) {
        const actions = withButtons(buttons)
        const drawn = firstPlaces(actions, shape, level).map((place, at) => ({
          kind: actions[at]?.kind ?? 'button',
          place,
        }))
        found.push(...faults(drawn, { width, height }, `${buttons}, ${width} by ${height}, level ${level}`))
      }
  expect(found).toEqual([])
})

test('a kept layout that is the arc as drawn follows the box shape; one a player moved stays where it was kept', () => {
  const actions = withButtons(6)
  const biggest = firstPlaces(actions, 'sideways', 2)
  expect(placesFor(actions, biggest, 'upright')).toEqual(firstPlaces(actions, 'upright', 2))
  const nudged = biggest.map((place) => Object.assign({}, place))
  const second = nudged[2]
  if (second) second.across += 8
  expect(placesFor(actions, nudged, 'upright')).toBe(nudged)
})

// Where a size a player asks for is held smaller because it cannot fit: buttons, box, levels asked, size of the
// biggest control shown instead. Everything else is shown as asked. The arc as drawn (the arc mockup) is wider than
// the old grid: upright (360 to 390 px across) a bigger stick meets a button straight left of the main one, in an
// example's short frame a bigger arc reaches Pause, and sideways the outer ring reaches the top at the biggest size.
// There the first sizes are shown, never smaller. The bigger sizes the owner approved are the drawn arcs above.
const heldSmaller = [
  '1, 640 by 212, +2: 1.25',
  '2, 360 by 640, +1: 1',
  '2, 360 by 640, +2: 1',
  '2, 360 by 699, +1: 1',
  '2, 360 by 699, +2: 1',
  '2, 390 by 844, +2: 1.25',
  '2, 640 by 212, +2: 1.25',
  '3, 360 by 640, +1: 1',
  '3, 360 by 640, +2: 1',
  '3, 360 by 699, +1: 1',
  '3, 360 by 699, +2: 1',
  '3, 390 by 844, +2: 1.25',
  '3, 640 by 212, +2: 1.25',
  '4, 360 by 640, +1: 1',
  '4, 360 by 640, +2: 1',
  '4, 360 by 699, +1: 1',
  '4, 360 by 699, +2: 1',
  '4, 390 by 844, +2: 1.25',
  '4, 667 by 375, +2: 1.25',
  '4, 640 by 360, +2: 1.25',
  '4, 780 by 339, +2: 1.25',
  '4, 686 by 339, +2: 1.25',
  '4, 640 by 212, +2: 1.25',
  '4, 760 by 240, +2: 1.25',
  '4, 700 by 260, +2: 1.25',
  '5, 360 by 640, +1: 1',
  '5, 360 by 640, +2: 1',
  '5, 360 by 699, +1: 1',
  '5, 360 by 699, +2: 1',
  '5, 390 by 844, +2: 1.25',
  '5, 667 by 375, +2: 1.25',
  '5, 640 by 360, +2: 1.25',
  '5, 780 by 339, +2: 1.25',
  '5, 686 by 339, +2: 1.25',
  '5, 640 by 212, +2: 1.25',
  '5, 760 by 240, +2: 1.25',
  '5, 700 by 260, +2: 1.25',
  '6, 360 by 640, +1: 1',
  '6, 360 by 640, +2: 1',
  '6, 360 by 699, +1: 1',
  '6, 360 by 699, +2: 1',
  '6, 390 by 844, +2: 1.25',
  '6, 667 by 375, +2: 1.25',
  '6, 640 by 360, +2: 1.25',
  '6, 780 by 339, +2: 1.25',
  '6, 686 by 339, +2: 1.25',
  '6, 640 by 212, +2: 1.25',
  '6, 760 by 240, +2: 1.25',
  '6, 700 by 260, +2: 1.25',
]

test('every size a player can reach is shown with nothing meeting, and the bigger sizes really are shown (criterion 12)', () => {
  const found: string[] = []
  const held: string[] = []
  for (let buttons = 1; buttons <= 6; buttons += 1)
    for (const [width, height, shape] of boxes)
      for (const levels of [-1, 1, 2]) {
        const box = { width, height }
        const asked = grown(firstPlaces(withButtons(buttons), shape), levels)
        const controls = asked.map((place, at) => ({ kind: withButtons(buttons)[at]?.kind ?? 'button', place }))
        const drawn = shown(controls, box, pauseOf(box))
        const at = `${buttons}, ${width} by ${height}, ${levels > 0 ? '+' : ''}${levels}`
        found.push(...faults(drawn, box, at, false))
        // Asked bigger, never drawn smaller than the first places.
        const first = firstPlaces(withButtons(buttons), shape)
        if (levels > 0 && drawn.some(({ place }, i) => place.size < (first[i]?.size ?? 0)))
          found.push(`${at}: drawn below its first sizes`)
        const biggest = Math.max(...drawn.map(({ place }) => place.size))
        if (biggest !== Math.max(...asked.map((place) => place.size))) held.push(`${at}: ${biggest}`)
      }
  expect(found).toEqual([])
  expect(held).toEqual(heldSmaller)
})

test('shown keeps a layout a player made meet on purpose as it is, and never changes the kept places', () => {
  const box = { width: 640, height: 360 }
  const controls: Placed[] = [
    { kind: 'button', place: { from: 'right', across: 62, up: 62, size: 1 } },
    { kind: 'button', place: { from: 'right', across: 70, up: 62, size: 1 } },
  ]
  expect(shown(controls, box, pauseOf(box))).toBe(controls)
  const fine = placed(withButtons(2), 'sideways')
  expect(shown(fine, box, pauseOf(box))).toBe(fine)
})

test('upright, Jump and Run start below the layout editor panel (its top two thirds) at the first size', () => {
  for (const box of [
    { width: 360, height: 640 },
    { width: 768, height: 1024 },
  ]) {
    const [, jump, run] = placed(withButtons(2), 'upright').map((control) => drawnBox(control, box))
    // The middle of each, where a finger presses it, is clear of the panel.
    expect(((jump?.top ?? 0) + (jump?.bottom ?? 0)) / 2).toBeGreaterThan(box.height * 0.66 + 8)
    expect(((run?.top ?? 0) + (run?.bottom ?? 0)) / 2).toBeGreaterThan(box.height * 0.66 + 8)
  }
})

test('the buttons sit on an arc round the main button: three on an inner ring, two farther out between them', () => {
  for (const shape of ['upright', 'sideways', 'short'] as const) {
    if (shape === 'upright') {
      for (const level of [0, 1, 2])
        for (const place of firstPlaces(withButtons(6), shape, level).slice(1))
          expect(drawnBox({ kind: 'button', place }, { width: 360, height: 492 }).left).toBeGreaterThanOrEqual(180)
      continue
    }
    if (shape === 'short') {
      expect(
        firstPlaces(withButtons(6), shape)
          .slice(1, 5)
          .map(({ across, up, size }) => [across, up, size * 80]),
      ).toEqual([
        [52, 56, 80],
        [130, 38, 60],
        [186, 81, 60],
        [140, 141, 60],
      ])
      continue
    }
    const [main, ...others] = firstPlaces(withButtons(6), shape).slice(1)
    const middle = { x: main?.across ?? 0, y: main?.up ?? 0 }
    const away = others.map((one) => Math.round(distance2D({ x: one.across, y: one.up }, middle)))
    const [inner, outer] = [away.slice(0, 3), away.slice(3)]
    expect(Math.max(...inner) - Math.min(...inner)).toBeLessThanOrEqual(1)
    expect(Math.max(...outer) - Math.min(...outer)).toBeLessThanOrEqual(1)
    expect(Math.min(...outer)).toBeGreaterThan(Math.max(...inner) + 40)
    // Each is to the main button's left or above it: none sits between it and a screen edge.
    expect(others.every((one) => one.across >= (main?.across ?? 0) - 1 || one.up >= (main?.up ?? 0) - 1)).toBe(true)
  }
})

test('the room between two round controls is measured between their circles', () => {
  const one = { left: 0, top: 0, right: 60, bottom: 60 }
  expect(roomBetween(one, { left: 70, top: 0, right: 130, bottom: 60 })).toBe(10)
  // Corner to corner the boxes overlap, but the circles are 15 px apart.
  expect(roomBetween(one, { left: 45, top: 60, right: 105, bottom: 120 })).toBeCloseTo(15)
})

test("a move button's push moves a control by whole px, off the drag's grid (criterion 16)", () => {
  const box = { width: 640, height: 360 }
  const place = { from: 'left' as const, across: 76, up: 76, size: 1 }
  expect(moved(place, 84, 276, box, 1)).toEqual({ from: 'left', across: 84, up: 84, size: 1 })
})

test('narrow portrait presets keep every button clear of the left half without moving custom layouts', () => {
  for (const paired of [false, true]) {
    const actions = withButtons(6)
    if (paired) {
      actions[2]!.label = '←'
      actions[3]!.label = '→'
    }
    for (const width of [320, 336, 356, 360]) {
      const box = { width, height: 492 }
      for (const level of [0, 1, 2]) {
        const places = placesFor(actions, firstPlaces(actions, 'sideways', level), 'upright', width)
        const pads = places.map((place, index): Placed => ({ kind: index ? 'button' : 'stick', place }))
        expect(faults(pads, box, String(width))).toEqual([])
        for (const pad of pads.slice(1)) expect(drawnBox(pad, box).left).toBeGreaterThan(width / 2)
        if (paired) {
          expect(places[2]!.up).toBe(places[3]!.up)
          expect(places[2]!.across).toBeGreaterThan(places[3]!.across)
        }
      }
    }
    const custom = firstPlaces(actions, 'upright')
    custom[1]!.across = 193
    expect(placesFor(actions, custom, 'upright', 320)).toBe(custom)
  }
})
