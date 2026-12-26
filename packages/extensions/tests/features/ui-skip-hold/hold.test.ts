import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRuleManager, createRuleMemory } from '@automataframework/core'
import { createSequencer } from '../../../src/entries/sequences.ts'
import {
  createSkipHold,
  skippableRun,
  stepSkipHold,
  type SkipInput,
  type SkipSettings,
} from '../../../src/ui-tips/hold.ts'

function session(tap = false, settings?: SkipSettings) {
  let hold = createSkipHold()
  return (now: number, down = false, other = false) => {
    const answer = stepSkipHold(hold, { now, down, tap, other, running: true }, settings)
    hold = answer.hold
    return answer
  }
}

test('CUT-37: a held first press only hints, a fresh hold sends once', () => {
  const frame = session()
  expect(frame(0, true).hold.phase).toBe('hint')
  expect(frame(10000, true)).toMatchObject({ send: false, hold: { phase: 'hint', share: 0 } })
  frame(10100)
  expect(frame(10200, true).hold.phase).toBe('holding')
  expect(frame(11100, true).hold.share).toBe(0.9)
  expect(frame(11101)).toMatchObject({ send: false, hold: { phase: 'hint', share: 0 } })
  expect(frame(12000, true).hold.share).toBe(0)
  expect(frame(12999, true).send).toBe(false)
  expect(frame(13000, true)).toMatchObject({ send: true, hold: { phase: 'sent' } })
  expect(frame(14000, true).send).toBe(false)
  frame(15000)
  expect(frame(16000, true).send).toBe(false)
})

test('CUT-37: three idle seconds dismiss the hint and stopping clears every phase', () => {
  const frame = session()
  expect(frame(0, false, true).hold.phase).toBe('hint')
  frame(500, false, true)
  expect(frame(3499).hold.phase).toBe('hint')
  expect(frame(3500).hold.phase).toBe('hidden')
  for (const phase of ['hidden', 'hint', 'holding', 'asking', 'sent'] as const) {
    const input = { now: 2000, running: false, down: true, other: false, tap: false }
    expect(stepSkipHold({ phase, since: 0, down: true, share: 0.8 }, input)).toMatchObject({
      send: false,
      hold: { phase: 'hidden', share: 0 },
    })
  }
})

test('CUT-38: both latch edges count and a dropped edge cannot confirm later', () => {
  const frame = session(true)
  expect(frame(0, true).hold.phase).toBe('asking')
  expect(frame(499).send).toBe(false)
  expect(frame(500).send).toBe(false)
  expect(frame(501, true).send).toBe(true)
  expect(frame(1100).send).toBe(false)
  const falling = session(true)
  falling(0, true)
  expect(falling(500).send).toBe(true)
})

test('CUT-38: other input and timeout dismiss the question even with a latched button', () => {
  const frame = session(true)
  frame(0, true)
  expect(frame(600, true, true)).toMatchObject({ send: false, hold: { phase: 'hidden' } })
  expect(frame(700, true).hold.phase).toBe('hidden')
  expect(frame(800).hold.phase).toBe('asking')
  expect(frame(8799).hold.phase).toBe('asking')
  expect(frame(8800)).toMatchObject({ send: false, hold: { phase: 'hidden' } })
})

test('CUT-39: only supplied time drives the same answers on replay', () => {
  const source = readFileSync(new URL('../../../src/ui-tips/hold.ts', import.meta.url), 'utf8')
  expect(source).not.toMatch(/Date\.now|performance\.now|setTimeout|setInterval|requestAnimationFrame/)
  const inputs: SkipInput[] = [true, false, true, true, true].map((down, index) => ({
    now: index * 100,
    down,
    running: true,
    tap: false,
    other: false,
  }))
  function replay() {
    let hold = createSkipHold()
    return inputs.map((input) => {
      const answer = stepSkipHold(hold, input, { holdSeconds: 0.2 })
      hold = answer.hold
      return answer
    })
  }
  expect(replay()).toEqual(replay())
  expect(replay().map(({ send }) => send)).toEqual([false, false, false, false, true])
})

const skippable = (file: string) => file === 'intro'

test('CUT-40: only the first run holding this player can be skipped', () => {
  const intro = { file: 'intro', player: 2, places: [{ path: ['step-1'], own: {} }] }
  const locked = { file: 'locked', places: [{ path: ['step-1'], own: {} }] }
  expect(skippableRun(undefined, 2, skippable)).toBeUndefined()
  expect(skippableRun({ runs: [intro] }, 1, skippable)).toBeUndefined()
  expect(skippableRun({ runs: [intro] }, 2, skippable)).toEqual(intro)
  const everyone = { file: 'intro' }
  expect(skippableRun({ runs: [intro, everyone] }, 1, skippable)).toEqual(everyone)
  expect(skippableRun({ runs: [locked] }, 2, skippable)).toBeUndefined()
  const sequences = { runs: [locked, intro] }
  const wait = { type: 'wait', ticks: 1 } as const
  const runner = createSequencer(createRuleManager(), [
    { id: 'locked', format: 1, kind: 'sequence', steps: [wait] },
    { id: 'intro', format: 1, kind: 'sequence', steps: [wait], skippable: true },
  ])
  expect(skippableRun(sequences, 2, skippable)).toBeUndefined()
  expect(runner.skip(testSimulation(), { tick: 0 }, sequences, () => ({ memory: createRuleMemory() }), 2)).toBe(false)
})
