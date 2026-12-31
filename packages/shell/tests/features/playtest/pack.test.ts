import { expect, test } from 'bun:test'
import { gunzipSync } from 'node:zlib'
import { newState } from '@automataframework/core'
import { appendInput, compact, encodeState, type Attempt, type PlaytestPack } from '../../../src/playtest/pack.ts'
import { recorder } from '../../../src/playtest/recorder.ts'

function pack(): PlaytestPack {
  return {
    format: 1,
    kind: 'playtestPack',
    game: 'garden',
    build: 'abc',
    size: { width: 360, height: 640, touch: true },
    actions: [],
    attempts: [],
  }
}
function attempt(seed: number): Attempt {
  return {
    seed,
    players: 1,
    from: 'start',
    runs: [[10, 0]],
    end: { tick: 10, hash: 'end', outcome: 'lose' },
    signals: { restartMilliseconds: 600, quit: false, confusionPauses: [{ tick: 2, seconds: 7 }] },
  }
}

test('held inputs share runs, digital directions use bits and analog coordinates keep their precision', () => {
  const actions = ['jump', 'use']
  const runs: NonNullable<Attempt['runs']> = []
  for (const x of [1, 1, 0.625, 0.625, -1, 0]) appendInput(actions, runs, [{ down: ['use'], sticks: { move: [x, 0] } }])
  expect(actions).toEqual(['jump', 'use', 'move:1,0', 'move', 'move:-1,0'])
  expect(runs).toEqual([
    [2, 6],
    [2, 2, [3, 0.625, 0]],
    [1, 18],
    [1, 2],
  ])
  appendInput(actions, runs, [
    { down: ['jump'], sticks: {} },
    { down: ['jump'], sticks: {} },
  ])
  expect(runs.at(-1)).toEqual([1, 33])
})

test('compaction counts UTF-8 bytes and retains the oldest result and signals and the newest runs', () => {
  const data = pack()
  const oldest = attempt(1)
  oldest.from = 'state'
  oldest.state = 'A'.repeat(8000)
  data.game = '楽'.repeat(700)
  data.attempts.push(oldest, attempt(2), attempt(3))
  const result = compact(data)
  expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(10240)
  expect(result.attempts[0]).toEqual({ seed: 1, players: 1, from: 'state', end: oldest.end, signals: oldest.signals })
  expect(result.attempts.slice(1)).toEqual(data.attempts.slice(1))
  expect(oldest.runs).toBeDefined()
})

test('a restored attempt has a gzip base64 snapshot immediately and after compression', async () => {
  const saved = { tick: 100, game: { text: '花'.repeat(25000) } }
  const restored = attempt(3)
  restored.from = 'state'
  const finished = encodeState(restored, saved)
  const decode = () => JSON.parse(gunzipSync(Buffer.from(restored.state!, 'base64')).toString())
  expect(decode()).toEqual(saved)
  await finished
  expect(decode()).toEqual(saved)
  expect(restored.state!.length).toBeLessThan(10240)
})

test('the first retry tick ends restart timing and only uninterrupted play counts toward a pause', () => {
  let time = 0
  const {
    tap,
    pack: read,
    resume,
    quit,
  } = recorder(
    pack(),
    () => 'hash',
    () => time,
    () => state,
  )
  const state = newState({ init: () => ({}), update: (current) => current }, { players: 1, seed: 7 })
  tap.begin(state)
  tap.step([], 0)
  time = 9000
  resume()
  tap.step([], 1)
  time += 5000
  tap.step([], 2)
  expect(read().attempts[0]!.signals.confusionPauses).toEqual([])
  time += 750
  tap.step([], 3)
  tap.ended('lose')
  time += 200
  tap.begin(state)
  time += 250
  tap.step([], 0)
  expect(read().attempts[0]!.signals).toEqual({
    restartMilliseconds: 450,
    quit: false,
    confusionPauses: [{ tick: 1, seconds: 5.75 }],
  })
  tap.ended('win')
  time += 30001
  expect(read().attempts[1]!.signals.quit).toBe(true)
  tap.begin(state)
  quit()
  expect(read().attempts[2]!.signals.quit).toBe(true)
})

test('a continuous analog trace too large for one pack replays from a matching snapshot', () => {
  const state = newState({ init: () => ({}), update: (current) => current }, { players: 1, seed: 9 })
  const recording = recorder(
    pack(),
    () => 'end',
    () => state.tick * 16,
    () => state,
  )
  recording.tap.begin(state)
  for (; state.tick < 700; state.tick++) {
    recording.tap.step([{ down: [], sticks: { move: [state.tick / 700, 0.25] } }], state.tick)
  }
  recording.tap.ended('win')
  const result = recording.pack()
  expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(10240)
  const last = result.attempts.at(-1)!
  const saved = JSON.parse(gunzipSync(Buffer.from(last.state!, 'base64')).toString())
  expect(last.runs![0]![2]).toEqual([0, saved.tick / 700, 0.25])
  expect(saved.tick + last.runs!.length).toBe(700)
  expect(last.end).toEqual({ tick: 700, hash: 'end', outcome: 'win' })
})
