// Where the buttons for a thing you can use sit (step 10a, criteria 10 and 10a): by the right thumb, clear of every
// touch control at its first place, whole inside the safe box. Boxes are in px from the safe box's top left corner.
import { expect, test } from 'bun:test'
import {
  type BarAsk,
  type BarPlace,
  barPlace,
  holdsPlace,
  keyHeight,
  markerPlace,
  touchHeight,
  touchWidth,
} from '../../../src/features/hint-place/place.ts'
import {
  type Box,
  type BoxShape,
  type Rect,
  drawnBox,
  firstPlaces,
  gapBetween,
  pauseOf,
} from '../../../src/features/touch-places/places.ts'

const action = (id: string, kind: 'button' | 'stick') => ({ id, label: id, kind, keys: [], pad: [] })
/** A stick and `count` buttons at their first places in a box of `shape`, drawn as the touch controls draw them. */
function controls(count: number, shape: BoxShape, box: Box): Rect[] {
  const actions = [
    action('move', 'stick'),
    ...'abcdef'
      .slice(0, count)
      .split('')
      .map((id) => action(id, 'button')),
  ]
  return firstPlaces(actions, shape).map((place, at) =>
    drawnBox({ kind: actions[at]?.kind === 'stick' ? 'stick' : 'button', place }, box),
  )
}

const boxes: Record<BoxShape, Box> = {
  short: { width: 640, height: 212 },
  sideways: { width: 640, height: 360 },
  upright: { width: 360, height: 640 },
}
const words = (count: number, width = 70): number[] => Array.from({ length: count }, () => width)
const ask = (over: Partial<BarAsk> & Pick<BarAsk, 'box'>): BarAsk => ({
  controls: [],
  others: [pauseOf(over.box)],
  touch: true,
  widths: words(1),
  lit: 0,
  more: 40,
  next: 0,
  ...over,
})
/** Every box the bar draws: its buttons, then its "..." or its Next. */
const drawn = (place: BarPlace): Rect[] => [...place.buttons, ...(place.extra ? [place.extra] : [])]
const inside = (rect: Rect, box: Box): boolean =>
  rect.left >= 0 && rect.top >= 0 && rect.right <= box.width && rect.bottom <= box.height
const widthOf = (rect: Rect): number => rect.right - rect.left
const heightOf = (rect: Rect): number => rect.bottom - rect.top

test('with no touch controls, one button sits in the bottom right corner, 48 tall and at least 88 wide', () => {
  const box = boxes.sideways
  const place = barPlace(ask({ box }))
  expect(place.way).toBe('row')
  expect(place.buttons).toEqual([{ left: 632 - touchWidth, top: 352 - touchHeight, right: 632, bottom: 352 }])
  expect(place.extra).toBeUndefined()
  expect(place.hidden).toEqual([])
})

test('a word wider than 88 px makes its button wider; three buttons sit in one row, 8 px apart, in order', () => {
  const box = boxes.sideways
  const place = barPlace(ask({ box, widths: [70, 130, 70] }))
  expect(place.buttons.map(widthOf)).toEqual([touchWidth, 130, touchWidth])
  const [first, second, third] = place.buttons as [Rect, Rect, Rect]
  expect([second.left - first.right, third.left - second.right]).toEqual([8, 8])
  expect(third.right).toBe(632)
  expect(place.buttons.every((one) => heightOf(one) === touchHeight && one.bottom === 352)).toBe(true)
})

for (const shape of ['short', 'sideways', 'upright'] as const)
  for (const count of [1, 2, 4])
    test(`beside a stick and ${count} button${count > 1 ? 's' : ''} at their first places in the ${shape} box, the buttons are whole, 8 px clear of every control, and hide none`, () => {
      const box = boxes[shape]
      const around = controls(count, shape, box)
      const place = barPlace(ask({ box, controls: around, widths: words(2) }))
      expect(place.hidden).toEqual([])
      expect(place.count).toBeGreaterThanOrEqual(1)
      for (const rect of drawn(place)) {
        expect(inside(rect, box)).toBe(true)
        for (const control of [...around, pauseOf(box)]) expect(gapBetween(rect, control)).toBeGreaterThanOrEqual(8)
      }
      for (const [index, rect] of drawn(place).entries())
        for (const other of drawn(place).slice(index + 1)) expect(gapBetween(rect, other)).toBeGreaterThanOrEqual(8)
    })

test('sideways, the row slides left from the corner until it is just 8 px clear of the buttons, in the gap by the stick', () => {
  const box = boxes.sideways
  const around = controls(4, 'sideways', box)
  const place = barPlace(ask({ box, controls: around, widths: words(3) }))
  expect(place.way).toBe('row')
  expect(place.count).toBe(3)
  const right = Math.max(...drawn(place).map((rect) => rect.right))
  const nearest = Math.min(
    ...around
      .slice(1)
      .filter((rect) => rect.bottom > 352 - touchHeight)
      .map((r) => r.left),
  )
  expect(right).toBe(nearest - 8)
})

test('upright, the buttons are one column, right-aligned, ending 12 px above the highest control on the right half', () => {
  const box = boxes.upright
  const around = controls(4, 'upright', box)
  const place = barPlace(ask({ box, controls: around, widths: [70, 120, 70] }))
  expect(place.way).toBe('column')
  expect(place.count).toBe(3)
  const highest = Math.min(...around.filter((rect) => rect.left + rect.right > box.width).map((rect) => rect.top))
  expect(Math.max(...place.buttons.map((rect) => rect.bottom))).toBe(highest - 12)
  expect(place.buttons.every((rect) => rect.right === box.width - 8)).toBe(true)
  const tops = place.buttons.map((rect) => rect.top)
  expect(tops).toEqual([...tops].toSorted((a, b) => a - b))
})

test('more actions than fit show the group the lit one is in, and "..." last; the least is one action and "..."', () => {
  const box = boxes.short
  const around = controls(4, 'short', box)
  const seven = barPlace(ask({ box, controls: around, widths: words(7), lit: 0 }))
  expect(seven.count).toBeLessThan(7)
  expect(seven.from).toBe(0)
  expect(seven.extra).toBeDefined()
  const each = seven.count
  const later = barPlace(ask({ box, controls: around, widths: words(7), lit: each }))
  expect([later.from, later.count]).toEqual([each, Math.min(each, 7 - each)])
  // The "..." is a button too: 48 tall, 88 wide, the row's last.
  const extra = seven.extra as Rect
  expect([heightOf(extra), widthOf(extra) >= touchWidth]).toEqual([touchHeight, true])
  expect(extra.left).toBeGreaterThan(Math.max(...seven.buttons.map((rect) => rect.right)))
})

test('with 20 actions the bar is no bigger than with 7', () => {
  for (const shape of ['short', 'sideways', 'upright'] as const) {
    const box = boxes[shape]
    const around = controls(4, shape, box)
    const span = (place: BarPlace): number[] => {
      const all = drawn(place)
      const [left, right] = [Math.min(...all.map((r) => r.left)), Math.max(...all.map((r) => r.right))]
      const [top, bottom] = [Math.min(...all.map((r) => r.top)), Math.max(...all.map((r) => r.bottom))]
      return [right - left, bottom - top]
    }
    const [seven, twenty] = [7, 20].map((count) => span(barPlace(ask({ box, controls: around, widths: words(count) }))))
    expect((twenty as number[])[0]).toBeLessThanOrEqual((seven as number[])[0] as number)
    expect((twenty as number[])[1]).toBeLessThanOrEqual((seven as number[])[1] as number)
  }
})

test('controls spread along the whole bottom: the bar keeps its corner with one action and "...", and hides the controls under it', () => {
  const box = boxes.sideways
  // Eight buttons in a row from edge to edge, as a player could drag them.
  const spread = Array.from({ length: 8 }, (_, at) => ({
    left: 8 + at * 78,
    top: 290,
    right: 70 + at * 78,
    bottom: 352,
  }))
  const place = barPlace(ask({ box, controls: spread, widths: words(3) }))
  expect(place.count).toBe(1)
  expect(place.extra).toBeDefined()
  expect(Math.max(...drawn(place).map((rect) => rect.right))).toBe(632)
  expect(place.hidden.length).toBeGreaterThan(0)
  // What stays shown is 8 px clear of the bar; what is hidden is under it.
  for (const [index, control] of spread.entries()) {
    const near = drawn(place).some((rect) => gapBetween(rect, control) < 8)
    expect(place.hidden.includes(index)).toBe(near)
  }
})

test('with keys or a pad, the same row sits 12 px in from the bottom right corner, each button 40 tall, with no "..."', () => {
  const box = boxes.sideways
  const place = barPlace(ask({ box, touch: false, widths: [96, 60, 60] }))
  expect(place.way).toBe('row')
  expect(place.extra).toBeUndefined()
  expect(place.buttons.map(widthOf)).toEqual([96, 60, 60])
  expect(place.buttons.every((rect) => heightOf(rect) === keyHeight && rect.bottom === 348)).toBe(true)
  expect(Math.max(...place.buttons.map((rect) => rect.right))).toBe(628)
})

test("with keys or a pad and more than one hint in reach, Next sits at the row's end, at least 32 tall", () => {
  const box = boxes.sideways
  const place = barPlace(ask({ box, touch: false, widths: [96, 60], next: 70 }))
  const next = place.extra as Rect
  expect(next.right).toBe(628)
  expect(heightOf(next)).toBeGreaterThanOrEqual(32)
  expect(next.left - Math.max(...place.buttons.map((rect) => rect.right))).toBe(8)
  expect(place.buttons.every((rect) => rect.top <= next.top && rect.bottom >= next.bottom)).toBe(true)
})

test('with keys in the 212 px box and seven long words, the row holds what fits and Next rolls on to the rest', () => {
  const box = boxes.short
  const place = barPlace(ask({ box, touch: false, widths: words(7, 120), next: 70, lit: 6 }))
  expect(place.count).toBeLessThan(7)
  expect(place.from + place.count).toBe(7)
  for (const rect of drawn(place)) expect(inside(rect, box)).toBe(true)
})

test('a HUD chip at the bottom right keeps the row clear of it too', () => {
  const box = boxes.sideways
  const chip = { left: 520, top: 300, right: 628, bottom: 348 }
  const place = barPlace(ask({ box, others: [pauseOf(box), chip], widths: words(1) }))
  expect(gapBetween(place.buttons[0] as Rect, chip)).toBeGreaterThanOrEqual(8)
})

test("a marker sits at the thing's place, kept whole inside the picture and below a HUD chip it would meet", () => {
  const picture = { left: 0, top: 0, right: 640, bottom: 360 }
  expect(markerPlace({ x: 200, y: 150 }, 22, picture, [])).toEqual({ x: 200, y: 150 })
  expect(markerPlace({ x: -30, y: 400 }, 22, picture, [])).toEqual({ x: 11, y: 349 })
  const chip = { left: 12, top: 12, right: 120, bottom: 50 }
  expect(markerPlace({ x: 60, y: 30 }, 22, picture, [chip])).toEqual({ x: 60, y: 50 + 4 + 11 })
})

/** The box around everything the bar draws. */
const around = (place: BarPlace): Rect => {
  const all = drawn(place)
  return {
    left: Math.min(...all.map((rect) => rect.left)),
    top: Math.min(...all.map((rect) => rect.top)),
    right: Math.max(...all.map((rect) => rect.right)),
    bottom: Math.max(...all.map((rect) => rect.bottom)),
  }
}
/** The widest and tallest the bar ever draws for `count` actions, whichever one is lit. */
const most = (count: number, over: Partial<BarAsk> & Pick<BarAsk, 'box'>) => {
  const all = Array.from({ length: count }, (_, lit) =>
    around(barPlace(ask({ ...over, widths: words(count, 90), lit }))),
  )
  return { width: Math.max(...all.map(widthOf)), height: Math.max(...all.map(heightOf)) }
}

for (const shape of ['short', 'sideways', 'upright'] as const)
  for (const touch of [true, false])
    test(`criterion 10a: with 20 actions the bar is no bigger than with 7 (${shape} box, ${touch ? 'touch' : 'keys'})`, () => {
      const box = boxes[shape]
      const over = { box, touch, controls: touch ? controls(4, shape, box) : [], next: touch ? 0 : 70 }
      const seven = most(7, over)
      const twenty = most(20, over)
      expect(twenty.width).toBeLessThanOrEqual(seven.width)
      expect(twenty.height).toBeLessThanOrEqual(seven.height)
    })

test('an upright column stops short of a marker on a thing: fewer buttons in a group, none over the thing', () => {
  const box = boxes.upright
  const ring = { left: 160, top: 300, right: 204, bottom: 344 }
  const place = barPlace(
    ask({ box, controls: controls(1, 'upright', box), others: [pauseOf(box), ring], widths: words(7, 200), lit: 0 }),
  )
  expect(place.count).toBeLessThan(7)
  for (const rect of drawn(place)) expect(gapBetween(rect, ring)).toBeGreaterThanOrEqual(8)
})

test("a Hold chip sits above its ring, below it when above meets a HUD chip, and stays whole at the picture's sides", () => {
  const picture = { left: 0, top: 0, right: 640, bottom: 360 }
  const chip = { width: 120, height: 28 }
  expect(holdsPlace([{ x: 300, y: 200 }], -1, 22, chip, picture, [])[0] as Rect).toEqual({
    left: 240,
    top: 153,
    right: 360,
    bottom: 181,
  })
  // A HUD chip over the thing: the marker moved below it, and the Hold chip goes below the marker, not back on the chip.
  const hud = { left: 12, top: 12, right: 140, bottom: 60 }
  const marker = markerPlace({ x: 30, y: 40 }, 22, picture, [hud])
  const below = holdsPlace([marker], -1, 22, chip, picture, [hud])[0] as Rect
  expect(gapBetween(below, hud)).toBeGreaterThan(0)
  expect(below.top).toBe(marker.y + 11 + 8)
  // Near either side it is moved in, whole.
  expect((holdsPlace([{ x: 10, y: 200 }], -1, 22, chip, picture, [])[0] as Rect).left).toBe(0)
  expect((holdsPlace([{ x: 635, y: 200 }], -1, 22, chip, picture, [])[0] as Rect).right).toBe(640)
  // At the top of the picture there is no room above: below.
  expect((holdsPlace([{ x: 300, y: 20 }], -1, 22, chip, picture, [])[0] as Rect).top).toBe(20 + 11 + 8)
})

test('10a I3 round 2: two hollow rings 56 px apart place their wide Hold chips off each other; the lit one is skipped', () => {
  const picture = { left: 0, top: 0, right: 1280, bottom: 720 }
  const chip = { width: 226, height: 28 }
  const rings = [
    { x: 344, y: 300 },
    { x: 400, y: 300 },
  ]
  const [first, second] = holdsPlace(rings, -1, 22, chip, picture, []) as [Rect, Rect]
  expect(first.bottom).toBeLessThanOrEqual(300)
  expect(second.top).toBeGreaterThanOrEqual(300)
  expect(gapBetween(first, second)).toBeGreaterThan(0)
  // The lit thing shows no Hold chip, so the one after it stays above.
  const [, beside] = holdsPlace(rings, 0, 22, chip, picture, []) as [Rect, Rect]
  expect(beside.bottom).toBeLessThanOrEqual(300)
})
