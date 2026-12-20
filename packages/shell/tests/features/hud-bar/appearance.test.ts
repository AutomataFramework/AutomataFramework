import { expect, test } from 'bun:test'
import { watchBarAppearance } from '../../../src/features/hud-slots/appearance.ts'

test('G6: skip only the slots of newly appeared bars, even with several temporary bars', () => {
  const left = {} as Element
  const right = {} as Element
  const chip = { parentElement: left } as Element
  const first = { parentElement: left } as Element
  const second = { parentElement: right } as Element
  const bars: Element[] = []
  const hud = { querySelectorAll: () => bars } as unknown as HTMLElement
  const onlyBars = watchBarAppearance(hud)
  const changed = (...targets: Element[]) => onlyBars(targets.map((target) => ({ target }) as ResizeObserverEntry))

  bars.push(first)
  expect(changed(hud, left)).toBe(false)
  expect(changed(left)).toBe(false)
  bars.push(second)
  expect(changed(right)).toBe(true)
  expect(changed(chip)).toBe(false)
  bars.pop()
  expect(changed(right)).toBe(false)
  bars.push(second)
  expect(changed(right, chip)).toBe(false)
  bars.shift()
  expect(changed(left)).toBe(false)
  bars.push(first)
  expect(changed(left, chip)).toBe(false)
  bars.length = 0
  expect(changed(left, right)).toBe(false)
  bars.push(first, second)
  expect(changed(left, right)).toBe(true)
})
