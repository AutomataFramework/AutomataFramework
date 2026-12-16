// A tap on the bar as `next` presses and then `use` (step 10a, criterion 10a). A small game here keeps `lit` the way
// every game does (`nextLit`), and a stand-in reader turns the bar's touches into one tick's inputs, as core's does.
import { expect, test } from 'bun:test'
import { type Hint, nextLit } from '@automataframework/core'
import { type Tap, send, tapOn, tapStep } from '../../../src/features/hint-list/tap.ts'

/** The reader's touch: held while down; a press that came and went still counts for the next read. */
function reader() {
  const held = new Set<string>()
  const pending = new Set<string>()
  return {
    touch(action: string, down: boolean): void {
      if (down) {
        held.add(action)
        pending.add(action)
      } else held.delete(action)
    },
    read(): string[] {
      const down = [...new Set([...held, ...pending])]
      pending.clear()
      return down
    },
  }
}

type Tick = { tick: number; down: string[]; lit: number }

/**
 * Plays `ticks` ticks of a game with things of `counts` actions (`counts` may change by tick). The bar's frame runs
 * before each tick with the list the last tick handed over; `lift` is the tick the finger comes up.
 */
function play(options: {
  counts: (tick: number) => number[]
  tap: (list: Hint[]) => Tap
  lift?: number
  ticks?: number
  lit?: number
  at?: (thing: number, tick: number) => number
}): { ticks: Tick[]; used: string[] } {
  const input = reader()
  let [lit, wasDown, held] = [options.lit ?? 0, false, 0]
  let list: Hint[] = []
  let tap: Tap | undefined
  const ticks: Tick[] = []
  const used: string[] = []
  const hintsOf = (tick: number): Hint[] =>
    options.counts(tick).flatMap((count, thing) =>
      Array.from({ length: count }, (_, action) => ({
        label: `action${action}`,
        thing: `t${options.at?.(thing, tick) ?? thing * 10}`,
        at: { x: options.at?.(thing, tick) ?? thing * 10, y: 0 },
      })),
    )
  for (let tick = 0; tick < (options.ticks ?? 80); tick += 1) {
    if (tick === 1) tap = options.tap(list)
    if (tap && tick === options.lift) tap = { ...tap, finger: false }
    if (tap) {
      const step = tapStep(tap, tick, list)
      tap = step.tap
      send(step.press, input.touch)
    }
    const down = input.read()
    const counts = options.counts(tick + 1)
    const nextDown = down.includes('next')
    held = nextDown ? (wasDown ? held + 1 : 0) : 0
    lit = nextLit(lit, counts, nextDown && !wasDown, held)
    wasDown = nextDown
    const now = hintsOf(tick + 1)
    if (lit >= now.length) lit = 0
    // A use is the tick it goes down: the lit one then is what it does.
    if (down.includes('use') && !ticks.at(-1)?.down.includes('use')) used.push(`${now[lit]?.thing}:${now[lit]?.label}`)
    list = now.map((one, index) => Object.assign(one, { lit: index === lit }))
    ticks.push({ tick: tick + 1, down, lit })
  }
  return { ticks, used }
}

const nextPresses = (ticks: Tick[]): number =>
  ticks.filter((one, index) => one.down.includes('next') && !ticks[index - 1]?.down.includes('next')).length
const longestNext = (ticks: Tick[]): number => {
  let [run, most] = [0, 0]
  for (const one of ticks) [run, most] = one.down.includes('next') ? [run + 1, Math.max(most, run + 1)] : [0, most]
  return most
}
const aim =
  (label: string, thing = 't0', use = true) =>
  (list: Hint[]) =>
    tapOn(list.find((one) => one.label === label && one.thing === thing) as Hint, use)

test('a tap on the lit one presses only use', () => {
  const run = play({ counts: () => [7], tap: aim('action0'), lift: 3 })
  expect(nextPresses(run.ticks)).toBe(0)
  expect(run.used).toEqual(['t0:action0'])
})

test('a tap on the third of seven presses next twice, an up tick between, then use on the third', () => {
  const run = play({ counts: () => [7], tap: aim('action2'), lift: 2 })
  expect(nextPresses(run.ticks)).toBe(2)
  expect(longestNext(run.ticks)).toBe(1)
  expect(run.used).toEqual(['t0:action2'])
})

test('a tap on a button of the next group lights it the same way and uses it', () => {
  const run = play({ counts: () => [7], tap: aim('action5'), lift: 2 })
  expect(nextPresses(run.ticks)).toBe(5)
  expect(run.used).toEqual(['t0:action5'])
})

test('"..." presses next until the first hint not showing is lit, and not use', () => {
  const run = play({
    counts: () => [7],
    tap: aim('action3', 't0', false),
    lift: 2,
  })
  expect(nextPresses(run.ticks)).toBe(3)
  expect(run.used).toEqual([])
  expect(run.ticks.at(-1)?.lit).toBe(3)
})

test("a thing's ring presses next until that thing's first hint is lit, and not use", () => {
  const run = play({
    counts: () => [2, 2, 2],
    tap: aim('action0', 't20', false),
    lift: 2,
  })
  expect(run.ticks.at(-1)?.lit).toBe(4)
  expect(run.used).toEqual([])
})

test('a finger held keeps use down until it lifts', () => {
  const run = play({ counts: () => [1], tap: aim('action0'), lift: 30 })
  const using = run.ticks.filter((one) => one.down.includes('use')).map((one) => one.tick)
  expect(using[0]).toBe(2)
  expect(using.at(-1)).toBeGreaterThanOrEqual(30)
  expect(using.length).toBe((using.at(-1) as number) - 1)
  expect(run.ticks.at(-1)?.down).toEqual([])
})

test('the seventh of seven with the finger down for 60 ticks: six presses, an up tick between each, never a jump', () => {
  const run = play({
    counts: () => [3, 4],
    tap: aim('action3', 't10'),
    lift: 61,
    ticks: 90,
  })
  expect(nextPresses(run.ticks)).toBe(6)
  expect(longestNext(run.ticks)).toBe(1)
  // Each lit step is one further on: 0, 1, ... 6, with no jump past a thing's actions.
  const lits = [...new Set(run.ticks.map((one) => one.lit))]
  expect(lits).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(run.used).toEqual(['t10:action3'])
})

test('a list that changes mid-tap: the tapped hint gone, no use', () => {
  const run = play({
    counts: (tick) => (tick < 4 ? [7] : [2]),
    tap: aim('action5'),
    lift: 2,
  })
  expect(run.used).toEqual([])
})

test('a list that changes mid-tap: the tapped hint moved later in the list, use only once it is lit', () => {
  // A second thing comes into reach first in the list at tick 4: the tapped thing's actions move three on.
  const run = play({
    counts: (tick) => (tick < 4 ? [4] : [3, 4]),
    at: (thing, tick) => (tick < 4 ? 50 : thing === 0 ? 0 : 50),
    tap: (list) => tapOn(list[3] as Hint, true),
    lift: 2,
  })
  expect(run.used).toEqual(['t50:action3'])
})

test('a list that never lights it stops after as many presses as the list is long', () => {
  // A game that never moves `lit`: the presses run out, and use is never sent.
  const input = reader()
  const list = Array.from({ length: 4 }, (_, at) => ({
    label: `a${at}`,
    at: { x: 0, y: 0 },
    lit: at === 0,
  }))
  let tap: Tap | undefined = tapOn(list[2] as Hint, true)
  let presses = 0
  for (let tick = 0; tick < 40 && tap; tick += 1) {
    const step = tapStep(tap, tick, list)
    ;({ tap } = step)
    if (step.press === 'next') presses += 1
    expect(step.press).not.toBe('use-down')
    send(step.press, input.touch)
    input.read()
  }
  expect(tap).toBeUndefined()
  expect(presses).toBe(4)
})
