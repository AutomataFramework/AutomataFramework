import { expect, test } from 'bun:test'
import { createGraphics, levelsDiffer, pixelRatioCap } from '../../../src/features/graphics/graphics.ts'

test('each level caps the pixel ratio: Low 1, Medium 1.5, High the screen own', () => {
  expect(pixelRatioCap(1)).toBe(1)
  expect(pixelRatioCap(2)).toBe(1.5)
  expect(pixelRatioCap(3)).toBe(Number.POSITIVE_INFINITY)
})

/** Feeds the watcher one reading a second. */
const run = (graphics: ReturnType<typeof createGraphics>, fps: number[]) => {
  for (const one of fps) graphics.second(one)
}

test('Auto starts at Medium on a touch screen and High otherwise, and steps down after 3 slow seconds, never up', () => {
  const touch = createGraphics({ setting: () => 0, coarse: true })
  expect(touch.level.get()).toBe(2)
  expect(createGraphics({ setting: () => 0, coarse: false }).level.get()).toBe(3)
  run(touch, [20, 20])
  expect(touch.level.get()).toBe(2)
  run(touch, [20])
  expect(touch.level.get()).toBe(1)
  run(touch, [20, 20, 20, 20])
  expect(touch.level.get()).toBe(1)
  run(touch, [60, 60, 60, 60])
  expect(touch.level.get()).toBe(1)
})

test('a slow second between quick ones never steps down; nothing is read before the first frames', () => {
  const g = createGraphics({ setting: () => 0, coarse: false })
  run(g, [0, 0, 0, 20, 20, 60, 20, 20, 60])
  expect(g.level.get()).toBe(3)
})

test('a level the player picked is kept whatever the frame rate', () => {
  let setting = 3
  const g = createGraphics({ setting: () => setting, coarse: true })
  expect(g.level.get()).toBe(3)
  run(g, [10, 10, 10, 10])
  expect(g.level.get()).toBe(3)
  setting = 1
  g.settingChanged()
  expect(g.level.get()).toBe(1)
  setting = 0
  g.settingChanged()
  expect(g.level.get()).toBe(2)
})

// Review finding 3 (#68): on a screen with one device pixel per point every level drew the same pixels, so the row
// changed nothing a player could see. It shows only where the levels draw differently.
test('the levels draw differently only on a screen sharper than one pixel per point', () => {
  expect(levelsDiffer(1)).toBe(false)
  expect(levelsDiffer(0.9)).toBe(false)
  expect(levelsDiffer(1.25)).toBe(true)
  expect(levelsDiffer(2)).toBe(true)
})
