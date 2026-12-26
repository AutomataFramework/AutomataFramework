import { test, expect } from 'bun:test'
import { gameTick, jumpTiming } from '../../../src/index.ts'

test('a frozen input clock consumes neither late jump nor buffered press time', () => {
  const timers = Object.freeze({ lastGround: 4, pressed: null, airJumps: 0, cut: false })
  const rules = {
    jumpSpeed: 6,
    coyoteTicks: 2,
    jumpBufferTicks: 2,
    airJumps: 0,
    hopCut: 0.5,
    apexSpeed: 1,
    apexGravity: 0.5,
  }
  const tick = gameTick({ tick: 46, pace: { frozenTicks: 40 } })
  const press = { jumpPressed: true, jumpHeld: true }
  const falling = { grounded: false, rise: -2 }
  const late = jumpTiming(timers, press, falling, tick, rules)
  expect(late.jumped).toBe(true)
  expect(late.rise).toBe(6)
  expect(jumpTiming(timers, press, falling, tick + 1, rules).jumped).toBe(false)
  const buffered = jumpTiming({ ...timers, lastGround: null }, press, falling, 4, rules)
  const land = (time: number) =>
    jumpTiming(buffered.timers, { ...press, jumpPressed: false }, { ...falling, grounded: true }, time, rules)
  expect(land(tick).jumped).toBe(true)
  expect(land(tick + 1).jumped).toBe(false)
  expect(buffered.timers.pressed).toBe(4)
  expect(timers.lastGround).toBe(4)
})
