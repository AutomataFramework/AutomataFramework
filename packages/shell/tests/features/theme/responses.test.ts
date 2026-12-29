import { expect, test } from 'bun:test'
import { secondsFromTicks, ticksPerSecond } from '@automataframework/core'
import { fill } from '../../../src/theme/moves.ts'
import { returnStick } from '../../../src/touch-controls/floating.ts'

function display() {
  let time = 0
  let next = 0
  const pending = new Map<number, FrameRequestCallback>()
  const home = {
    left: '80px',
    top: '210px',
    motion: '1',
    getPropertyValue: (name: string) => (name === '--mo' ? home.motion : ''),
  }
  const view = {
    performance: { now: () => time },
    getComputedStyle: () => home,
    requestAnimationFrame(callback: FrameRequestCallback) {
      pending.set(++next, callback)
      return next
    },
    cancelAnimationFrame: (id: number) => pending.delete(id),
  }
  function frame(seconds: number) {
    time += seconds * 1000
    const callbacks = [...pending.values()]
    pending.clear()
    for (const callback of callbacks) callback(time)
  }
  const element = () => ({ style: {}, ownerDocument: { defaultView: view } }) as unknown as HTMLElement
  const meter = element()
  const stick = element()
  return {
    home,
    frame,
    meter,
    stick,
    pending,
    width: () => parseFloat(meter.style.width),
    offset: (): [number, number] => [parseFloat(stick.style.marginLeft) || 0, parseFloat(stick.style.marginTop) || 0],
  }
}

test('rapid meter updates preserve momentum through a reversal', () => {
  const { meter, frame, width, pending } = display()
  const bar = fill(meter, 0)
  bar.update(90)
  frame(secondsFromTicks(1))
  const moving = width()
  expect(moving).toBeGreaterThan(0)
  expect(moving).toBeLessThan(90)
  bar.update(100)
  bar.update(0)
  expect(width()).toBe(moving)
  frame(secondsFromTicks(1))
  expect(width()).toBeGreaterThan(moving)
  for (let index = 0; index < ticksPerSecond; index++) frame(secondsFromTicks(1))
  expect(width()).toBe(0)
  expect(pending.size).toBe(0)
})

test('meter and floating stick follow the same path across refresh rates', () => {
  const samples = [ticksPerSecond / 2, ticksPerSecond, ticksPerSecond * 2].map((rate) => {
    const { meter, stick, frame, width, offset, pending } = display()
    fill(meter, 0).update(100)
    returnStick(stick, [205, 135])
    expect(offset()).toEqual([125, -75])
    for (let index = 0; index < rate / 30; index++) frame(1 / rate)
    const [x, y] = offset()
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(125)
    expect(y).toBeCloseTo(-0.6 * x, 5)
    const partial = [width(), x, y]
    for (let index = 0; index < rate; index++) frame(1 / rate)
    expect(meter.style.width).toBe('100%')
    expect(offset()).toEqual([0, 0])
    expect(pending.size).toBe(0)
    return partial
  })
  for (const sample of samples) sample.forEach((value, index) => expect(value).toBeCloseTo(samples[0]![index]!, 5))
})

function afterFrame(seconds: number) {
  const { meter, stick, frame, width, offset } = display()
  fill(meter, 0).update(100)
  returnStick(stick, [20, 270])
  frame(seconds)
  return [width(), ...offset()]
}

test('a stalled frame advances both responses by at most fifty milliseconds', () => {
  expect(afterFrame(1)).toEqual(afterFrame(0.05))
  expect(afterFrame(1)).not.toEqual(afterFrame(0.04))
})

test('Less motion snaps both parts on release and during a move', () => {
  for (const level of ['0.4', '0']) {
    const { home, meter, stick, frame, offset, pending } = display()
    const bar = fill(meter, 0)
    bar.update(75)
    returnStick(stick, [20, 270])
    frame(secondsFromTicks(1))
    home.motion = level
    frame(secondsFromTicks(1))
    expect(meter.style.width).toBe('75%')
    expect(offset()).toEqual([0, 0])
    bar.update(25)
    returnStick(stick, [125, 95])
    expect(meter.style.width).toBe('25%')
    expect(offset()).toEqual([0, 0])
    expect(pending.size).toBe(0)
  }
})

test('a new touch and meter teardown cancel outstanding frames', () => {
  const { meter, stick, pending, frame, offset } = display()
  const bar = fill(meter, 0)
  bar.update(100)
  const cancel = returnStick(stick, [30, 250])
  frame(secondsFromTicks(1))
  cancel()
  bar.destroy()
  expect(pending.size).toBe(0)
  expect(offset()).toEqual([0, 0])
})
