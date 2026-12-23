import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  createContext,
  provide,
  release,
  signpost,
  takeFeedback,
  cue,
  playSound,
  takeSounds,
  death,
  fade,
} from '@automataframework/core'
import { takeCues } from '@automataframework/core/browser'
import { frameSize } from '../../../src/film-layer/copy.ts'
import { createShownFrame } from '../../../src/frames/shown.ts'

test('G41: pixel art grows in whole steps, capped at 1920, and only video crops odd sizes', () => {
  for (const video of [false, true]) {
    expect(frameSize(320, 180, 4, true, video)).toEqual({ width: 1280, height: 720, grown: 4 })
    expect(frameSize(320, 180, 12, true, video)).toEqual({ width: 1920, height: 1080, grown: 6 })
    expect(frameSize(641, 361, 4, false, video)).toEqual({
      width: video ? 640 : 641,
      height: video ? 360 : 361,
      grown: 1,
    })
  }
})

test('G36, G37, G39: tick waits, silent cues and the original sign, fade and death survive two exports', () => {
  const own = createContext()
  let tick = 60
  provide(own, () => {
    signpost(testSimulation(), 'first', 60)
    death(testSimulation(), 60)
    fade(testSimulation(), 60, 12, 12, 12)
  })
  let lines = takeFeedback(testSimulation(own))
  const original = lines
  const heard: string[] = []
  const muted: boolean[] = []
  const drawn: number[] = []
  const shown = createShownFrame({
    own,
    tick: () => tick,
    refreshHud: () => drawn.push(tick),
    emit: (items) => {
      if (items.length) lines = items
    },
    captions: () => heard.push(...takeCues(testSimulation(own)).map((item) => item.words)),
    mute: (on) => muted.push(on),
  })
  const stop = shown.holds(() => lines)
  for (const end of [260, 270]) {
    shown.keep(10)
    tick = 10
    shown.reset()
    expect(shown.clock.now()).toBe(0)
    const due: number[] = []
    shown.clock.wait(2000, () => due.push(tick))
    shown.clock.wait(4000, () => due.push(tick))
    provide(own, () => {
      signpost(testSimulation(), 'second', 11)
      cue(testSimulation(), 'bell')
      playSound(testSimulation(), 'bell')
    })
    for (tick = 11; tick <= end; tick++) shown.film()
    expect(takeSounds(testSimulation(own))).toEqual([])
    expect(takeCues(testSimulation(own))).toEqual([])
    expect(due).toEqual([130, 250])
    expect(lines[0]).toMatchObject({ type: 'sign', words: 'second' })
    tick = 60
    shown.restore()
    expect(lines).toEqual(original)
    expect(drawn.at(-1)).toBe(60)
  }
  expect(heard).toEqual(['bell', 'bell'])
  expect(muted).toEqual([true, false, true, false])
  stop()
  release(own)
})
