import { expect, test } from 'bun:test'
import { createFeelDisplay } from '../../../src/feedback/feel/feel.ts'

const full = { shakeStrength: 100, motion: 0, hitFlash: true } as const

test('A23: one tick takes the strongest shake and trauma decays quadratically', () => {
  const feel = createFeelDisplay()
  feel.add(
    [0.2, 0.4, 0.3].map((strength) => ({ type: 'shake', strength })),
    0,
  )
  for (const shakeStrength of [0, 100, 200]) {
    const options = { ...full, shakeStrength }
    expect(feel.frame(0, 0, options).x).toBeCloseTo((8 * 0.4 ** 2 * shakeStrength) / 100)
    const { x, y } = feel.frame(100, 0, options)
    expect(Math.hypot(x, y)).toBeCloseTo((8 * 0.2 ** 2 * shakeStrength) / 100)
  }
  expect(feel.frame(200, 0, full).running).toBe(false)
})

test('A24: Less halves movement and light, None removes them, Hit flash controls only light', () => {
  const feel = createFeelDisplay()
  feel.add(
    [
      { type: 'death', at: 10, ticks: 150 },
      { type: 'shake', strength: 1 },
      { type: 'flash', strength: 0.8 },
    ],
    0,
  )
  for (const motion of [0, 1, 2] as const) {
    const settings = { ...full, motion }
    const scale = 1 - motion / 2
    expect(feel.frame(0, 10, settings)).toMatchObject({ x: 8 * scale, flash: 0.8 * scale, dark: 0 })
    expect(feel.frame(150, 19, settings)).toMatchObject({ flash: 0.4 * scale, dark: 0.5 * scale })
    expect(feel.frame(300, 28, settings)).toMatchObject({ flash: 0, dark: scale })
    expect(feel.frame(2000, 28, settings).dark).toBe(scale)
    expect(feel.frame(0, 28, { ...settings, hitFlash: false })).toMatchObject({ x: 8 * scale, flash: 0, dark: 0 })
  }
  expect(feel.frame(2500, 159, full).dark).toBe(1)
  expect(feel.frame(2501, 160, full).dark).toBe(0)
})

test('A25: a stronger hit changes the band without restarting the fade or relighting a dark edge', () => {
  const feel = createFeelDisplay()
  const flash = (now: number, strength: number) => {
    feel.add([{ type: 'flash', strength }], now)
    return feel.frame(now, 0, full)
  }
  expect(flash(0, 0.35)).toMatchObject({ band: 4, flash: 0.35 })
  expect(flash(150, 1)).toMatchObject({ band: 9, flash: 0.5 })
  expect(flash(225, 0.1).flash).toBe(0.25)
  expect(flash(320, 1).flash).toBe(0)
  expect(flash(334, 0.5)).toMatchObject({ band: 9, flash: 0.5 })
})

test('a directional kick follows camera strength and reduced motion', () => {
  const display = createFeelDisplay()
  display.add([{ type: 'kick', strength: 0.01, direction: [1, 0, 0] }], 0)
  expect(display.frame(0, 0, full, false, 400).x).toBe(4)
  expect(display.frame(0, 0, { ...full, motion: 1 }, false, 400).x).toBe(2)
  expect(display.frame(0, 0, { ...full, motion: 2 }, false, 400).x).toBe(0)
  expect(display.frame(0, 0, { ...full, shakeStrength: 0 }, false, 400).x).toBe(0)
  expect(display.frame(150, 0, full, false, 400).running).toBe(false)
})

test('a rollback kick adds only its delta to the impulse left after 75 ms', () => {
  const feel = createFeelDisplay()
  feel.add([{ type: 'kick', strength: 0.04, direction: [1, 0, 0] }], 0)
  feel.add([{ type: 'kick', strength: 0.01, direction: [1, 0, 0] }], 75)
  expect(feel.frame(75, 0, full, false, 100).x).toBeCloseTo(3)
  expect(feel.frame(150, 0, full, false, 100).x).toBeCloseTo(1.5)
  expect(feel.frame(225, 0, full, false, 100).running).toBe(false)
})

test('the strongest kick in a batch keeps its direction', () => {
  const feel = createFeelDisplay()
  feel.add(
    [
      { type: 'kick', strength: 0.5, direction: [0, 0, 1] },
      { type: 'kick', strength: 0.2, direction: [1, 0, 0] },
    ],
    0,
  )
  expect(feel.frame(0, 0, full, false, 100)).toMatchObject({ x: 0, y: -50 })
})

test('a self-shaking camera suppresses kick movement and animation', () => {
  const feel = createFeelDisplay()
  feel.add([{ type: 'kick', strength: 0.5, direction: [1, 0, 0] }], 0)
  expect(feel.frame(0, 0, full, true, 100)).toMatchObject({ x: 0, y: 0, running: false })
})

test('overlapping kicks stay within one screen width', () => {
  const feel = createFeelDisplay()
  feel.add([{ type: 'kick', strength: 1, direction: [-1, 0, 0] }], 0)
  feel.add([{ type: 'kick', strength: 1, direction: [0, 1, 0] }], 0)
  const { x, y } = feel.frame(0, 0, full, false, 100)
  expect(x).toBeCloseTo(-y)
  expect(Math.hypot(x, y)).toBeCloseTo(100)
})

test('a zero view scale keeps the kick finite and clears the picture translation', () => {
  const feel = createFeelDisplay()
  feel.add([{ type: 'kick', strength: 0.02, direction: [1, 0, 0] }], 0)
  expect(feel.frame(0, 0, full, false, 400, 2)).toMatchObject({ x: 4, translate: '8px 0px' })
  expect(feel.frame(0, 0, full, false, 400, 0)).toMatchObject({ x: 8, translate: '' })
})
