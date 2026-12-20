import { expect, test } from 'bun:test'
import { black } from '../../src/features/level-fade/fade.ts'
import { rise } from '../../src/features/touch-aside/aside.ts'
import { travel } from '../../src/features/credits/roll.ts'
import { resumeCount } from '../../src/features/resume-count/count.ts'
import { readPath } from '../../src/features/hud-values/read-path.ts'
import { textParts } from '../../src/features/shows/text.ts'
import { createFlow, flowProblems } from '../../src/features/flow/flow.ts'
import { type Flow } from '../../src/features/formats/formats.ts'

test('A30: both ramps meet a solid hold from 18 through 24, and None draws nothing', () => {
  const line = { type: 'fade', at: 100, out: 18, hold: 6, in: 18 } as const
  for (let elapsed = -1; elapsed <= 43; elapsed++) {
    const edge = Math.min(elapsed, 42 - elapsed)
    expect(black(line, 100 + elapsed, 0)).toBeCloseTo(Math.max(0, Math.min(1, edge / 18)))
    expect(black(line, 100 + elapsed, 1)).toBeCloseTo(Math.max(0, Math.min(1, (edge - 10.8) / 7.2)))
    expect(black(line, 100 + elapsed, 2)).toBe(0)
  }
})

test('A32: the lowest overlapping arc member sets the rise for every button', () => {
  const card = { left: 100, right: 300, top: 400.5 }
  const group = [
    { left: 270, right: 330, bottom: 414 },
    { left: 307, right: 367, bottom: 420 },
    { left: 308, right: 368, bottom: 430 },
  ]
  expect(rise(group, card)).toBe(28)
  expect(rise(group.slice(2), card)).toBe(0)
  expect(rise(group, { ...card, top: 428 })).toBe(0)
  expect(rise([], card)).toBe(0)
})

test('A33: translated gaps and state paths can reorder and repeat without parsing markup', () => {
  const state = { game: { life: { deaths: 3 }, name: '<b>text</b>' } }
  expect(
    textParts(
      {
        type: 'text',
        words: 'summary',
        fills: { label: 'name' },
        shows: { count: 'game.life.deaths', who: 'game.name' },
      },
      (word, gaps) =>
        word === 'name' ? 'Nombre' : `${gaps?.['label']} ${gaps?.['who']}: ${gaps?.['count']} / ${gaps?.['count']}`,
      (path) => readPath(state, path),
    ),
  ).toEqual(['Nombre ', '<b>text</b>', ': ', '3', ' / ', '3', ''])
})

test('A34: credits travel by elapsed time at the text scale', () => {
  for (const scale of [1, 1.15, 1.3]) {
    expect(travel(1000, scale, false)).toBe(40 * scale)
    expect(travel(250, scale, true)).toBe(40 * scale)
  }
})

test('A35: count duration follows motion and an interrupted count starts afresh', () => {
  let now = 5
  const count = resumeCount(() => now)
  expect(count.holds()).toBe(false)
  for (const [motion, duration] of [
    [0, 1000],
    [1, 400],
  ] as const) {
    count.start(motion)
    now--
    count.draw()
    expect(count.current.get()).toEqual({ number: 3, progress: 0 })
    now++
    for (const number of [3, 2, 1]) {
      now += duration - 1
      count.draw()
      expect(count.current.get()?.number).toBe(number)
      expect(count.holds()).toBe(true)
      now++
    }
    expect(count.holds()).toBe(false)
    count.draw()
    expect(count.current.get()).toBeNull()
    count.start(motion)
    count.stop()
    expect(count.holds()).toBe(false)
  }
  count.start(2)
  expect(count.current.get()).toBeNull()
})

test('A35: only a playing place can opt in, with or without a HUD', () => {
  const flow: Flow = {
    format: 1,
    kind: 'flow',
    id: 'flow',
    start: 'menu',
    screens: {
      menu: { screen: 'menu', on: { start: 'level' } },
      level: { play: true, resumeCount: true, on: { next: 'hud' } },
      hud: { hud: 'hud', resumeCount: true, on: {} },
    },
  }
  const machine = createFlow(flow)
  expect(machine.place().resumeCount).toBeUndefined()
  machine.send('start')
  expect(machine.place().resumeCount).toBe(true)
  machine.send('next')
  expect(machine.place().resumeCount).toBe(true)
  flow.screens['menu']!.resumeCount = true
  expect(flowProblems(flow, new Set(['menu']), new Set(['hud']))).toMatchObject([{ name: 'menu' }])
})
