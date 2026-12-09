// Where the pop-ups sit (criterion 18): at the bottom middle, between the on-screen controls when there is room for them
// there, else full width and above the controls; a control high up is never in the way. Boxes are in page pixels.
import { expect, test } from 'bun:test'
import { popupsPlace } from '../../../src/features/parts/place.ts'

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
})
const sideways = box(0, 0, 640, 212)
const size = { wanted: 442, least: 272, gap: 12 }

test('with nothing in the way, the pop-ups sit at the bottom middle, as wide as wanted', () => {
  expect(popupsPlace(sideways, [], size)).toEqual({ centre: 320, width: 442, bottom: 12 })
})

test('between a stick on the left and a button on the right they keep to the bottom, as wide as the room there', () => {
  const place = popupsPlace(sideways, [box(45, 108, 103, 103), box(537, 108, 78, 78)], size)
  expect(place).toEqual({ centre: (148 + 12 + 537 - 12) / 2, width: 537 - 12 - (148 + 12), bottom: 12 })
})

test('with too little room between the controls they go full width, above the highest control under them', () => {
  const upright = box(0, 0, 360, 640)
  expect(popupsPlace(upright, [box(3, 447, 102, 102), box(281, 408, 78, 78)], { ...size, wanted: 336 })).toEqual({
    centre: 180,
    width: 336,
    bottom: 640 - 408 + 12,
  })
})

test('a control across the middle sends them above it; one beside them, not under them, does not', () => {
  expect(popupsPlace(sideways, [box(280, 150, 80, 50)], size).bottom).toBe(212 - 150 + 12)
  const tight = { ...size, least: 600 }
  expect(popupsPlace(sideways, [box(280, 150, 80, 50), box(600, 20, 30, 180)], tight).bottom).toBe(212 - 150 + 12)
})

test('a control in the top half is never in the way', () => {
  expect(popupsPlace(sideways, [box(280, 10, 80, 50)], size)).toEqual({ centre: 320, width: 442, bottom: 12 })
})

test('a stage away from the page corner gives the same place, counted from the stage', () => {
  const moved = box(100, 50, 640, 212)
  const controls = [box(145, 158, 103, 103), box(637, 158, 78, 78)]
  expect(popupsPlace(moved, controls, size)).toEqual(
    popupsPlace(sideways, [box(45, 108, 103, 103), box(537, 108, 78, 78)], size),
  )
})

test('a screen that fits with the pop-ups under it keeps them at the bottom middle', () => {
  const card = { ...box(108, 20, 425, 120), tall: 200 }
  expect(popupsPlace(sideways, [], size, card)).toEqual({ centre: 320, width: 442, bottom: 12 })
})

test("a screen that needs the whole box keeps its buttons; the pop-ups go beside it, in the wider side's width", () => {
  expect(popupsPlace(sideways, [], size, { ...box(108, 8, 425, 196), tall: 280 })).toEqual({
    centre: 54,
    width: 108 - 24,
    bottom: 12,
    side: 108,
  })
  expect(popupsPlace(sideways, [], size, { ...box(150, 8, 425, 196), tall: 280 })).toMatchObject({
    centre: 75,
    width: 150 - 24,
  })
  expect(popupsPlace(sideways, [], size, { ...box(60, 8, 425, 196), tall: 280 })).toMatchObject({
    centre: 640 - 155 / 2,
    width: 155 - 24,
  })
})

test('a side under 4em wide, with its gaps, is too thin: the pop-ups keep the bottom place', () => {
  // least / 4 is 68 px here: a 90 px side leaves a 66 px column.
  expect(popupsPlace(sideways, [], size, { ...box(90, 8, 460, 196), tall: 280 })).toEqual({
    centre: 320,
    width: 442,
    bottom: 12,
  })
})
