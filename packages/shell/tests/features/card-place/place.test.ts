// Design round I2: where the mistake card sits. Numbers measured on the test game (design round logs, 2026-12-16).
import { expect, test } from 'bun:test'
import { type Area, placeCard } from '../../../src/features/card-place/place.ts'

const area = (left: number, top: number, width: number, height: number): Area => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
})
const hud = [area(12, 12, 84, 36), area(134, 12, 92, 36), area(300, 12, 48, 48)]

test('an upright small phone: the card goes above the picture, under the HUD, not onto the game', () => {
  const box = area(0, 0, 360, 640)
  const pads = [area(252, 401, 80, 80), area(34, 486, 104, 104)]
  const picture = area(0, 219, 360, 203)
  const place = placeCard(box, pads, hud, picture, 128)
  expect(place.top).toBe(219 - 8 - 128)
  // A taller card than the band stops under the HUD's lowest chip and covers the picture less than lifted would.
  expect(placeCard(box, pads, hud, picture, 190).top).toBe(60 + 8)
})

test('lifted over the pads, a card already under the picture stays lifted', () => {
  const box = area(0, 0, 360, 740)
  const pads = [area(252, 500, 80, 80), area(34, 590, 104, 104)]
  const place = placeCard(box, pads, hud, area(0, 100, 360, 200), 128)
  expect(place).toEqual({ lift: 740 - 500 })
})

test('a tablet: the card sits low between the stick and the jump pad, as board 2 draws it', () => {
  const box = area(0, 0, 810, 1080)
  const pads = [area(142, 855, 103, 103), area(616, 705, 78, 78)]
  const place = placeCard(box, pads, hud, area(0, 310, 810, 455), 190)
  expect(place).toEqual({ gap: { left: 253, width: 355 }, lift: 0 })
})

test('a sideways phone: the card sits low between the pads on the left and on the right', () => {
  const box = area(0, 0, 640, 360)
  const pads = [area(40, 200, 104, 104), area(520, 180, 80, 80)]
  expect(placeCard(box, pads, hud, area(0, 0, 640, 360), 128)).toEqual({ gap: { left: 152, width: 360 }, lift: 0 })
})

test('no touch controls: the card keeps its place at the bottom', () => {
  expect(placeCard(area(0, 0, 1280, 720), [], hud, area(0, 0, 1280, 720), 128)).toEqual({ lift: 0 })
})

test('a pad hidden or outside the box is not counted', () => {
  const box = area(0, 0, 640, 360)
  expect(placeCard(box, [area(40, 200, 0, 0), area(40, 400, 80, 80)], hud, undefined, 128)).toEqual({ lift: 0 })
})
