import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { ratio, toRgb } from '../../lib/contrast.ts'
import { strengthOf } from '../../../src/features/touch-controls/fade.ts'

test('the buttons show at their own strength for two seconds after a touch, then at 86% at most', () => {
  expect(strengthOf(1, 500, false)).toBe(1)
  expect(strengthOf(1, 1999, false)).toBe(1)
  expect(strengthOf(1, 2000, false)).toBe(0.86)
  expect(strengthOf(0.5, 3500, false)).toBe(0.5)
  // Their own strength, when it is lower, is never raised to 86%.
  expect(strengthOf(0.3, 3500, false)).toBe(0.3)
  expect(strengthOf(0.5, 100, false)).toBe(0.5)
})

test('while they are being moved they never fade', () => {
  expect(strengthOf(1, 60_000, true)).toBe(1)
})

test('on white, the idle stick and action buttons retain contrast for the scene and labels', () => {
  const css = readFileSync(new URL('../../../src/features/screens/styles/hud.css', import.meta.url), 'utf8')
  const white: [number, number, number] = [255, 255, 255]
  for (const selector of ['.stick', '.button', '.button.main']) {
    const rule = css
      .split('button.pad' + selector)
      .find((part, index) => index > 0 && part.split('}')[0]?.includes('background:'))
    const colour = rule?.match(/background: (rgba\([^)]+\))/)?.[1]
    expect(colour).toBeDefined()
    const alpha = Number(colour!.split(',').at(-1)!.slice(0, -1)) * strengthOf(1, 3000, false)
    const fill = toRgb(colour!).map((channel) => channel * alpha + 255 * (1 - alpha)) as typeof white
    expect(ratio(white, fill)).toBeGreaterThanOrEqual(selector === '.stick' ? 3 : 4.5)
  }
})
