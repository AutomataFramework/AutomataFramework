import { expect, test } from 'bun:test'
import { inputs, saved, setup } from './fixtures.ts'

test('make, join, full, cancel Ready, count and start with one seed', () => {
  const { make, browser, first, second, advance } = setup()
  const code = make()
  expect(code).toBe('ABCD')
  const extra = browser()
  extra.send({ type: 'join', code })
  expect(extra.last('refused').why).toBe('onlineRoomFull')
  first.send({ type: 'ready' })
  expect(first.last('room').count).toBe(0)
  second.send({ type: 'ready' })
  expect(first.last('room').count).toBe(3)
  advance(1000)
  expect(first.last('room').count).toBe(2)
  first.send({ type: 'ready' })
  advance(3000)
  expect(second.last('room').count).toBe(0)
  expect(second.messages.some((message) => message.type === 'start')).toBe(false)
  first.send({ type: 'ready' })
  advance(2000)
  expect(second.last('room').count).toBe(1)
  advance(1000)
  expect(first.last('start')).toEqual({ type: 'start', here: [0, 1], most: 2, seed: 12 })
  expect(second.last('start')).toEqual(first.last('start'))
  extra.send({ type: 'join', code })
  expect(extra.last('refused').why).toBe('onlineRoomPlaying')
  first.send(inputs(2))
  expect(second.last('inputs')).toEqual({ ...inputs(2), place: 0 })
})
test('three seconds quiet, idle and gone, then back with the keeper’s frame and suffix', () => {
  const { start, first, second, advance, browser } = setup()
  const code = start()
  const { token } = first.last('room')
  first.send(inputs(2))
  advance(2999)
  second.send(inputs(5))
  expect(first.closed).toBe(false)
  advance(1)
  expect(first.closed).toBe(true)
  expect(second.last('idle')).toEqual({ type: 'idle', place: 0, from: 3, to: 5 })
  expect(second.last('gone')).toEqual({ type: 'gone', place: 0, tick: 6 })
  const back = browser()
  back.send({ type: 'join', code, token: 'wrong' })
  expect(back.last('refused').why).toBe('onlineCouldNotReturn')
  back.send({ type: 'join', code, token })
  expect(back.last('room').place).toBe(0)
  expect(second.last('back')).toEqual({ type: 'back', place: 0, tick: 8 })
  expect(second.last('capture')).toEqual({ type: 'capture' })
  second.send({ type: 'memento', memento: saved(3) })
  expect(back.last('resync').inputs).toEqual([
    { ...inputs(5), place: 1 },
    second.last('idle'),
    second.last('gone'),
    second.last('back'),
  ])
})
test('a minute frees the place for a drop-in, or ends the match below least', () => {
  for (const least of [1, 2]) {
    const { start, first, second, advance, browser } = setup()
    const code = start(least)
    const { token } = second.last('room')
    second.drop()
    for (let tick = 2; tick <= 64; tick++) {
      advance(1000)
      first.send(inputs(tick))
      if (tick === 63) expect(first.last('room').places.length).toBe(2)
    }
    expect(first.last('room').places).toHaveLength(1)
    const guest = browser()
    guest.send({ type: 'join', code, token })
    expect(guest.last('refused').why).toBe('onlineCouldNotReturn')
    guest.send({ type: 'join', code })
    expect(guest.last('room').place).toBe(1)
    if (least === 2) expect(first.last('ended').why).toBe('onlineTooFew')
    else {
      expect(guest.last('back').place).toBe(1)
      first.send({ type: 'memento', memento: saved(64) })
      expect(guest.last('resync').memento).toEqual(saved(64))
    }
  }
})
test('one split per divergent tick, only the keeper can answer, a third split ends play', () => {
  const { start, first, second } = setup()
  start()
  first.send({ type: 'hash', tick: 0, hash: 'equal' })
  second.send({ type: 'hash', tick: 0, hash: 'equal' })
  for (const tick of [30, 60, 90]) {
    first.send({ type: 'hash', tick, hash: 'one' })
    second.send({ type: 'hash', tick, hash: 'two' })
    second.send({ type: 'hash', tick, hash: 'two' })
    if (tick === 90) break
    expect(first.last('split').tick).toBe(tick)
    expect(second.last('split').tick).toBe(tick)
    const before = second.messages.length
    second.send({ type: 'memento', memento: saved(tick) })
    expect(second.messages).toHaveLength(before)
    first.send({ type: 'memento', memento: saved(tick) })
    expect(second.last('resync').memento).toEqual(saved(tick))
  }
  expect(first.last('ended').why).toBe('onlineCannotKeep')
  expect(second.last('room').places.every((seat) => !seat.ready)).toBe(true)
})
test('rooms close when empty or after ten minutes without input', () => {
  const { make, first, second, browser, advance } = setup()
  const code = make()
  first.drop()
  second.drop()
  const guest = browser()
  guest.send({ type: 'join', code })
  expect(guest.last('refused').why).toBe('onlineNoRoom')
  guest.send({ type: 'make', least: 2, most: 4 })
  advance(600_000)
  expect(guest.closed).toBe(true)
})

test('resync keeps at most 600 ticks per place and cuts a batch at the requested tick', () => {
  const { first, second, start } = setup()
  start()
  const batch = { ...inputs(2), list: Array(500).fill(inputs(2).list[0]) }
  first.send(batch)
  second.send(inputs(3))
  first.send({ ...batch, from: 502, at: 500 })
  first.send({ type: 'hash', tick: 501, hash: 'one' })
  second.send({ type: 'hash', tick: 501, hash: 'two' })
  first.send({ type: 'memento', memento: saved(2) })
  const kept = second.last('resync').inputs
  expect(kept.map((entry) => entry.type === 'inputs' && [entry.place, entry.from, entry.list.length])).toEqual([
    [0, 402, 100],
    [1, 3, 1],
    [0, 502, 500],
  ])
  first.send({ type: 'hash', tick: 510, hash: 'one' })
  second.send({ type: 'hash', tick: 510, hash: 'two' })
  first.send({ type: 'memento', memento: saved(510) })
  const suffix = second.last('resync').inputs
  expect(suffix).toHaveLength(1)
  expect(suffix[0]).toMatchObject({ from: 510, place: 0 })
})

test('a drop-in after tick 600 can send from the announced return tick', () => {
  const { start, first, browser } = setup()
  const code = start(2, 3)
  first.send(inputs(600))
  first.send(inputs(1200))
  const guest = browser()
  guest.send({ type: 'join', code })
  const { tick } = guest.last('back')
  first.send({ type: 'memento', memento: saved(1200) })
  guest.send(inputs(tick))
  expect(first.last('inputs')).toEqual({ ...inputs(tick), place: 2 })
})

test('a player waiting 12 ticks ahead can resume after the slower player drops', () => {
  const { start, first, second, advance, browser } = setup()
  const code = start(2, 3)
  first.send(inputs(14))
  advance(100)
  second.send(inputs(2))
  second.drop()
  advance(2900)
  expect(first.closed).toBe(false)
  advance(100)
  expect(first.last('gone')).toEqual({ type: 'gone', place: 1, tick: 15 })
  advance(500)
  expect(first.closed).toBe(false)
  const guest = browser()
  guest.send({ type: 'join', code })
  first.send(inputs(15))
  expect(guest.last('inputs')).toEqual({ ...inputs(15), place: 0 })
})

test('two silent players at different ticks expire in order and the room closes', () => {
  const { start, first, second, advance, browser } = setup()
  const code = start()
  first.send(inputs(2))
  second.send(inputs(14))
  advance(3000)
  expect(first.closed).toBe(true)
  expect(second.closed).toBe(false)
  advance(2999)
  expect(second.closed).toBe(false)
  advance(1)
  expect(second.closed).toBe(true)
  const guest = browser()
  guest.send({ type: 'join', code })
  expect(guest.last('refused').why).toBe('onlineNoRoom')
})

test('a slow split gives the keeper and the resynced player three seconds to resume', () => {
  const { start, first, second, advance } = setup()
  start()
  first.send({ type: 'hash', tick: 0, hash: 'one' })
  second.send({ type: 'hash', tick: 0, hash: 'two' })
  advance(2900)
  first.send({ type: 'memento', memento: saved(0) })
  expect(second.last('resync').memento).toEqual(saved(0))
  advance(2999)
  expect(first.closed).toBe(false)
  expect(second.closed).toBe(false)
})
