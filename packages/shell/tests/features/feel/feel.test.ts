import { expect, test } from 'bun:test'
import { createFeel } from '../../../src/features/feel/feel.ts'

const full = { shakeStrength: 100, motion: 0, hitFlash: true } as const

test('A23: trauma adds, caps at one and decays quadratically to rest by half a second', () => {
  const feel = createFeel()
  const shake = { type: 'shake', strength: 0.6 } as const
  feel.add([shake], 0)
  expect(feel.frame(0, 0, full).x).toBeCloseTo(8 * 0.6 ** 2)
  feel.add([shake, shake], 50)
  for (const shakeStrength of [0, 100, 200]) {
    const options = { ...full, shakeStrength }
    expect(feel.frame(50, 0, options).x).toBe((8 * shakeStrength) / 100)
    const { x, y } = feel.frame(300, 0, options)
    expect(Math.hypot(x, y)).toBeCloseTo((2 * shakeStrength) / 100)
  }
  expect(feel.frame(550, 0, full).running).toBe(false)
})

test('A24: Less halves movement and light, None removes them, Hit flash controls only light', () => {
  const feel = createFeel()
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
  const feel = createFeel()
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
