import { expect, test } from 'bun:test'
import { dropped } from '../../../src/features/touch-drop/dropped.ts'
import {
  type Placed,
  drawnBox,
  firstPlaces,
  gapBetween,
  grown,
  pauseOf,
  shown,
} from '../../../src/features/touch-places/places.ts'

// Critic C, I1 (criterion 16): where `shown` draws the layout smaller, a drag and a move button are judged by what is
// drawn. Six buttons, "Help with buttons" on (+2), the example's 640 by 212 box: the layout is shown a level smaller.
const box = { width: 640, height: 212 }
const button = (id: string) => ({ id, label: id, kind: 'button' as const, keys: [], pad: [] })
const actions = [{ ...button('move'), kind: 'stick' as const }, ...['a', 'b', 'c', 'd', 'e', 'f'].map(button)]
const kept: Placed[] = grown(firstPlaces(actions, 'short'), 2).map((place, at) => ({
  kind: actions[at]?.kind ?? 'button',
  place,
}))
const drawnAt = (controls: Placed[], index: number): [number, number] => {
  const { left, top, right, bottom } = drawnBox(shown(controls, box, pauseOf(box))[index] as Placed, box)
  return [(left + right) / 2, (top + bottom) / 2]
}
const changed = (index: number, place: Placed['place']): Placed[] =>
  kept.map((one, at) => (at === index ? { ...one, place } : one))

test('drawn smaller, a control dropped anywhere clear of the others is drawn within half a grid step of the finger', () => {
  const drawn = shown(kept, box, pauseOf(box))
  expect(drawn[1]?.place.size).toBeLessThan(kept[1]?.place.size ?? 0)
  const others = drawn.filter((_, at) => at !== 2).map((one) => drawnBox(one, box))
  const half = (drawnBox(drawn[2] as Placed, box).right - drawnBox(drawn[2] as Placed, box).left) / 2
  const clear = (x: number, y: number): boolean =>
    others.every((one) => gapBetween(one, { left: x - half, top: y - half, right: x + half, bottom: y + half }) >= 8)
  const far: string[] = []
  for (let x = 328; x <= 576; x += 8)
    for (let y = 64; y <= 152; y += 8) {
      if (!clear(x, y)) continue
      const [atX, atY] = drawnAt(changed(2, dropped(kept, 2, x, y, box)), 2)
      if (Math.hypot(atX - x, atY - y) > 4) far.push(`${x}, ${y} drawn at ${atX}, ${atY}`)
    }
  expect(far).toEqual([])
})

test('drawn smaller, a move button moves the drawn control 8 px', () => {
  // The main button: 30 px of room all round it in the arc, so an 8 px push meets nothing.
  for (const [dx, dy] of [
    [8, 0],
    [-8, 0],
    [0, 8],
    [0, -8],
  ] as const) {
    const [fromX, fromY] = drawnAt(kept, 1)
    const [toX, toY] = drawnAt(changed(1, dropped(kept, 1, fromX + dx, fromY + dy, box, 1)), 1)
    expect([Math.round(toX - fromX) || 0, Math.round(toY - fromY) || 0]).toEqual([dx, dy])
  }
})
