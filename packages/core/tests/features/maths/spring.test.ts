import { expect, test } from 'bun:test'
import { springToward, ticksPerSecond } from '../../../src/index.ts'

function run(bounce: number) {
  const spring = { value: 0, velocity: 0 }
  return Array.from({ length: ticksPerSecond - 1 }, () => {
    expect(springToward(spring, 1, { speed: 2, bounce }, 1 / ticksPerSecond)).toBe(spring)
    return { ...spring }
  })
}

test('PHY-27 spring settles, bounces and repeats bit for bit', () => {
  const steady = run(0)
  expect(steady.every(({ value }) => value <= 1)).toBe(true)
  expect(steady.at(-1)!.value).toBeGreaterThan(0.999)
  const bouncing = run(0.5)
  expect(
    bouncing.slice(0, ticksPerSecond / 2).filter(({ value }, index) => value > 1 && bouncing[index - 1]!.value <= 1),
  ).toHaveLength(1)
  expect(run(0)).toEqual(steady)
  expect(run(0.5)).toEqual(bouncing)
  expect(() => springToward({ value: 0, velocity: 0 }, 1, { speed: 10.1, bounce: 0 }, 1 / ticksPerSecond)).toThrow(
    RangeError,
  )
})
