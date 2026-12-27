import { expect, test } from 'bun:test'
import { createSimulationHost } from '../../../src/index.ts'
import { mementoOf, restoreMemento } from '../../../src/replay/memento.ts'

function capture<GameState>(game: GameState) {
  using host = createSimulationHost()
  host.now = host.seen = [{ down: ['jump'], sticks: {} }]
  return mementoOf({ tick: 1, seed: 2, players: [{ id: 0 }], outcome: null, physics: null, game }, host)
}

test('capture and restore isolate plain data and preserve sparse arrays and unmasked inputs', () => {
  const slots = Object.assign([], { 1: undefined, 2: [{ score: 4 }], extra: 'kept' })
  slots.length = 5
  const record = { missing: undefined, slots }
  Object.setPrototypeOf(record, null)
  const game = { record, values: [null, true, false, 'jump', 1n, -0, NaN, Infinity] }
  const saved = capture(game)
  using host = createSimulationHost()
  const restored = restoreMemento(saved, host)
  for (const copy of [saved.state.game, restored.game]) {
    expect(copy).toStrictEqual(structuredClone(game))
    expect(Object.getPrototypeOf(copy.record)).toBe(Object.prototype)
    expect(Object.keys(copy.record.slots)).toEqual(['1', '2', 'extra'])
    expect(copy.record.slots.length).toBe(5)
    expect(Object.hasOwn(copy.record, 'missing')).toBe(true)
  }
  expect(saved.seen).toBe(saved.now)
  expect(host.seen).toBe(host.now)
  host.now[0]!.down.length = 0
  expect(saved.now[0]!.down).toEqual(['jump'])
  slots[2][0]!.score = 5
  restored.game.record.slots[2][0]!.score = 6
  expect(saved.state.game.record.slots[2][0]!.score).toBe(4)
})

test('the entire graph stays connected across collections, buffers, cycles and ordinary objects', () => {
  const shared = { score: 5 }
  const bytes = new Uint8Array([1, 2, 3])
  const game = {
    shared,
    bytes,
    view: bytes.subarray(1),
    map: new Map([[shared, new Set([shared])]]),
    date: new Date(123),
  }
  const saved = capture(game)
  using host = createSimulationHost()
  const restored = restoreMemento(saved, host)
  for (const copy of [saved.state.game, restored.game]) {
    expect(copy.map.get(copy.shared)?.has(copy.shared)).toBe(true)
    expect(copy.shared).not.toBe(shared)
    expect(copy.bytes.buffer).toBe(copy.view.buffer)
    expect(copy.bytes.buffer).not.toBe(bytes.buffer)
    expect(copy.date.getTime()).toBe(123)
    expect(copy.date).not.toBe(game.date)
  }
  restored.game.view[0] = 7
  expect(restored.game.bytes[1]).toBe(7)
  expect(saved.state.game.bytes[1]).toBe(2)
  const loop: unknown[] = []
  loop.push(loop, shared, shared)
  const snapshot = capture(loop)
  const back = restoreMemento(snapshot, host)
  expect(back.game[0]).toBe(back.game)
  expect(back.game[1]).toBe(back.game[2])
  expect(back.game[1]).not.toBe(snapshot.state.game[1])
})

test('special keys stay data, getters run once, and uncloneable fields still fail', () => {
  const value = { ['__proto__']: { score: 4 } }
  const copy = capture(value).state.game
  expect(Object.hasOwn(copy, '__proto__')).toBe(true)
  expect(Object.getPrototypeOf(copy)).toBe(Object.prototype)
  expect(copy.__proto__).not.toBe(value.__proto__)
  let calls = 0
  const saved = capture({
    get count() {
      return ++calls
    },
    date: new Date(0),
  })
  expect(saved.state.game.count).toBe(1)
  expect(calls).toBe(1)
  expect(() => capture({ invalid: Symbol() })).toThrow()
  expect(() => capture(new Proxy({}, {}))).toThrow()
  expect(() => capture({ invalid: () => 1 })).toThrow()
})

test('masked inputs keep shared actions without merging the two input frames', () => {
  using host = createSimulationHost()
  const sticks: Record<string, [number, number]> = { move: [1, 0] }
  host.now = [{ down: ['jump'], sticks }]
  host.seen = [{ down: [], sticks }]
  const saved = mementoOf({ tick: 1, seed: 2, players: [], outcome: null, physics: null, game: sticks }, host)
  restoreMemento(saved, host)
  expect(host.seen).not.toBe(host.now)
  expect(host.seen[0]!.sticks).toBe(host.now[0]!.sticks)
  expect(saved.state.game).toBe(saved.now[0]!.sticks)
  expect(host.now[0]!.sticks).not.toBe(saved.state.game)
  expect(saved.state.game).not.toBe(sticks)
})

test('each non-plain field keeps its native type when it is the only one in a snapshot', () => {
  for (const field of [new Date(123), new Uint16Array([8, 9]), new Map([['score', 4]]), new Set(['jump'])]) {
    const saved = capture(field)
    using host = createSimulationHost()
    const restored = restoreMemento(saved, host)
    expect(saved.state.game).toStrictEqual(structuredClone(field))
    expect(restored.game).toStrictEqual(structuredClone(field))
    expect(saved.state.game).not.toBe(field)
    expect(restored.game).not.toBe(saved.state.game)
  }
})
