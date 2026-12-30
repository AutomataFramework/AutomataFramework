import { describe, expect, test } from 'bun:test'
import { closeLoop, insideLoop, middleOf, spacing, trimThread } from '../src/thread.ts'

/** A square walked in steps of `spacing`, stopping just short of where it began. */
function square(side: number) {
  const steps = side / spacing
  const walk = Array.from({ length: steps }, (_, step) => step * spacing)
  return [
    ...walk.map((along) => ({ x: along, y: 0 })),
    ...walk.map((along) => ({ x: side, y: along })),
    ...walk.map((along) => ({ x: side - along, y: side })),
    ...walk.map((along) => ({ x: 0, y: side - along })),
  ].slice(1)
}

/** A point on a circle, one step of `spacing` after another. */
const round = (step: number) => ({ x: 22 * Math.cos(step / 5.5), y: 22 * Math.sin(step / 5.5) })

describe('closeLoop', () => {
  test('a thread that crosses itself gives the loop it closed', () => {
    const thread = square(40)
    const made = closeLoop([{ x: -8, y: 2 }, { x: 8, y: 2 }, ...thread.slice(4)], { x: 2, y: -2 })
    expect(made).toBeDefined()
    expect(insideLoop(made!.loop, { x: 20, y: 20 })).toBe(true)
    expect(insideLoop(made!.loop, { x: 60, y: 20 })).toBe(false)
  })
  test('a circle that runs back along itself closes too', () => {
    const thread = Array.from({ length: 34 }, (_, step) => round(step))
    const made = closeLoop(thread, round(34.4))
    expect(made && insideLoop(made.loop, { x: 0, y: 0 })).toBe(true)
  })
  test('a straight thread closes nothing', () => {
    const thread = Array.from({ length: 30 }, (_, step) => ({ x: step * spacing, y: 0 }))
    expect(closeLoop(thread, { x: 30 * spacing, y: 0 })).toBeUndefined()
  })
})

test('a thread keeps its newest points when it is trimmed', () => {
  const thread = Array.from({ length: 50 }, (_, step) => ({ x: step * spacing, y: 0 }))
  const kept = trimThread(thread, 40)
  expect(kept.at(-1)).toEqual(thread.at(-1)!)
  expect(kept.length).toBeLessThan(15)
})

test('the middle of a square is its middle', () => {
  const { x, y } = middleOf(square(40))
  expect(Math.abs(x - 20)).toBeLessThan(1)
  expect(Math.abs(y - 20)).toBeLessThan(1)
})
