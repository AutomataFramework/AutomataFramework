import { expect, test } from 'bun:test'
import { cameraShakeDefaults, cameraShakeLimits, length2D, shakeNoise, ticksPerSecond } from '@automataframework/core'
import { createFeelDisplay } from '../../../src/feedback/feel/feel.ts'

const full = { shakeStrength: 100, motion: 0, hitFlash: true } as const

test('A23: one tick takes the strongest shake and trauma decays quadratically', () => {
  const feel = createFeelDisplay()
  feel.add(
    [0.2, 0.4, 0.3].map((strength) => ({ type: 'shake', strength })),
    0,
    0,
  )
  for (const shakeStrength of [0, 100, 200]) {
    const options = { ...full, shakeStrength }
    const tick = ticksPerSecond / 10
    const { x, y } = feel.frame(100, tick, options)
    const amount = (0.2 * 0.2 * shakeStrength) / 100
    const phase = cameraShakeDefaults.noiseSpeed / 10
    expect(x).toBeCloseTo(14 * amount * shakeNoise(0, phase), 9)
    expect(y).toBeCloseTo(-11 * amount * shakeNoise(0, phase + 100), 9)
    expect(feel.frame(900, tick, options)).toMatchObject({ x, y })
  }
  expect(feel.frame(200, ticksPerSecond / 5, full).running).toBe(false)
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
    10,
  )
  const offset = feel.frame(0, 11, full).x
  expect(offset).not.toBe(0)
  for (const motion of [0, 1, 2] as const) {
    const settings = { ...full, motion }
    const scale = 1 - motion / 2
    expect(feel.frame(0, 11, settings).x).toBeCloseTo(offset * scale, 9)
    expect(feel.frame(0, 10, settings)).toMatchObject({ flash: 0.8 * scale, dark: 0 })
    expect(feel.frame(150, 19, settings)).toMatchObject({ flash: 0.4 * scale, dark: 0.5 * scale })
    expect(feel.frame(300, 28, settings)).toMatchObject({ flash: 0, dark: scale })
    expect(feel.frame(2000, 28, settings).dark).toBe(scale)
    expect(feel.frame(0, 28, { ...settings, hitFlash: false })).toMatchObject({ flash: 0, dark: 0 })
  }
  expect(feel.frame(2500, 159, full).dark).toBe(1)
  expect(feel.frame(2501, 160, full).dark).toBe(0)
})

test('A25: a stronger hit changes the band without restarting the fade or relighting a dark edge', () => {
  const feel = createFeelDisplay()
  const flash = (now: number, strength: number) => {
    feel.add([{ type: 'flash', strength }], now, 0)
    return feel.frame(now, 0, full)
  }
  expect(flash(0, 0.35)).toMatchObject({ band: 4, flash: 0.35 })
  expect(flash(150, 1)).toMatchObject({ band: 9, flash: 0.5 })
  expect(flash(225, 0.1).flash).toBe(0.25)
  expect(flash(320, 1).flash).toBe(0)
  expect(flash(334, 0.5)).toMatchObject({ band: 9, flash: 0.5 })
})

const picture = { clientWidth: 400, clientHeight: 225 }
const kick = { type: 'kick', strength: 1, direction: [1, 0, 0] } as const

test('a directional kick follows camera strength and reduced motion', () => {
  const display = createFeelDisplay()
  display.add([kick], 0, 0)
  for (const motion of [0, 1, 2] as const) {
    expect(display.frame(0, 0, { ...full, motion }).x).toBe(10 * (1 - motion / 2))
  }
  expect(display.frame(0, 0, { ...full, shakeStrength: 0 }).running).toBe(false)
  expect(display.frame(0, cameraShakeDefaults.kickTicks, full).running).toBe(false)
})

test('a rollback kick adds only its delta to the remaining impulse', () => {
  const feel = createFeelDisplay()
  feel.add([{ ...kick, strength: 0.4 }], 0, 0)
  feel.add([{ ...kick, strength: 0.1 }], 75, 4.5)
  expect(feel.frame(75, 4.5, full).x).toBeCloseTo(3)
  expect(feel.frame(150, 9, full).x).toBeCloseTo(1.5)
  expect(feel.frame(225, 13.5, full).running).toBe(false)
})

test('the strongest kick in a batch keeps its direction', () => {
  const feel = createFeelDisplay()
  feel.add(
    [
      { ...kick, strength: 0.5, direction: [0, 0, 1] },
      { ...kick, strength: 0.2 },
    ],
    0,
    0,
  )
  expect(feel.frame(0, 0, full)).toMatchObject({ x: 0, y: 5 })
})

test('a self-shaking camera suppresses noise and kick without suppressing flash', () => {
  const feel = createFeelDisplay()
  feel.add([kick, { type: 'shake', strength: 1 }, { type: 'flash', strength: 1 }], 0, 0, true)
  expect(feel.frame(0, 1, full, true, picture)).toMatchObject({ translate: '', scale: '', flash: 1 })
  expect(feel.frame(500, 1, full, false, picture)).toMatchObject({ x: 0, y: 0, running: false })
  feel.add([kick], 500, 1)
  expect(feel.frame(500, 1, full, true, picture)).toMatchObject({ translate: '', scale: '', running: false })
})

test('overlapping kicks stay within the kick limit', () => {
  const feel = createFeelDisplay()
  feel.add([{ ...kick, direction: [-1, 0, 0] }], 0, 0)
  feel.add([{ ...kick, direction: [0, 1, 0] }], 0, 0)
  const { x, y } = feel.frame(0, 0, full)
  expect(x).toBeCloseTo(y)
  expect(length2D({ x, y })).toBeCloseTo(cameraShakeLimits.kickPixels)
})

test('a zero view scale keeps the kick finite and clears both picture transforms', () => {
  const feel = createFeelDisplay()
  feel.add([kick], 0, 0)
  expect(feel.frame(0, 0, full, false, picture, 2)).toMatchObject({ x: 10, translate: '20px 0px' })
  expect(feel.frame(0, 0, full, false, picture, 0)).toMatchObject({ x: 10, translate: '', scale: '' })
})

test.each([
  [360, 640],
  [390, 844],
  [1280, 720],
] as const)('CSS scale covers the full kick and shake reach at %i by %i', (width, height) => {
  const canvas = { clientWidth: width, clientHeight: height }
  const { kickPixels, offsetPixels } = cameraShakeLimits
  for (const strength of [0, 1]) {
    const feel = createFeelDisplay()
    feel.add([kick, { type: 'shake', strength }], 0, 0)
    for (const [motion, shakeStrength, gain] of [
      [0, 100, 1],
      [1, 100, 0.5],
      [0, 200, 2],
      [1, 200, 1],
    ] as const) {
      const maxReachAcross = (kickPixels + strength * offsetPixels.x) * gain
      const maxReachUp = (kickPixels + strength * offsetPixels.y) * gain
      const scale = Number(feel.frame(0, 0, { ...full, motion, shakeStrength }, false, canvas).scale)
      for (const serialized of [Number(String(scale)), Number(scale.toPrecision(6))]) {
        expect(((serialized - 1) * width) / 2).toBeGreaterThanOrEqual(maxReachAcross)
        expect(((serialized - 1) * height) / 2).toBeGreaterThanOrEqual(maxReachUp)
      }
    }
  }
})

test('a kick with little or no trauma keeps every corner covered at 200 percent', () => {
  for (const strength of [0, 0.01, 1]) {
    const feel = createFeelDisplay()
    feel.add(
      [
        { ...kick, direction: [0.6, 0.8, 0] },
        { type: 'shake', strength },
      ],
      0,
      0,
    )
    for (let tick = 0; tick < cameraShakeDefaults.kickTicks; tick++) {
      const frame = feel.frame(0, tick, { ...full, shakeStrength: 200 }, false, picture, 2)
      const [x, y] = frame.translate.split(' ').map((value) => Math.abs(parseFloat(value)))
      const extra = (Number(frame.scale) - 1) / 2
      expect(x!).toBeLessThanOrEqual(extra * picture.clientWidth + 1e-9)
      expect(y!).toBeLessThanOrEqual(extra * picture.clientHeight + 1e-9)
      if (!strength) {
        const reach = 40 * (1 - tick / cameraShakeDefaults.kickTicks)
        const exactScale = 1 + (2 * reach) / picture.clientHeight
        expect(Number(frame.scale) / exactScale).toBeCloseTo(1.00001, 9)
      }
    }
  }
})
