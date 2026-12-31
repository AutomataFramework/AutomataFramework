import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createRooms } from '@automataframework/rooms/logic'
import type { ClientMessage, RoomListener } from '@automataframework/rooms/protocol'
import { createOnlinePlay } from '../../../src/online/play.ts'
import { requestLoad, type PrepareLoad } from '@automataframework/core'
import { game } from './game.ts'

function network(loaders: PrepareLoad[] = [], secondGame?: string) {
  let time = 0
  let die = 0
  const now = () => time
  const relay = createRooms({ now, dice: () => ++die })
  const pending: (() => void)[] = []
  function flush(until?: () => boolean) {
    while (pending.length) {
      if (until?.()) break
      pending.shift()!()
    }
  }
  function player(id?: string) {
    const events: [string, number | undefined][] = []
    const states: string[] = []
    const attempts: number[] = []
    const sent: ClientMessage[] = []
    let offlineUntil = 0
    let drop: () => void
    const prepareLoad = loaders.shift()
    const play = createOnlinePlay(
      prepareLoad
        ? {
            ...game,
            update(state, inputs, simulation) {
              if (state.tick === 3) requestLoad(simulation, 'yard')
              return game.update(state, inputs, simulation)
            },
          }
        : game,
      {
        ...(id && { about: { game: id, build: '' } }),
        prepareLoad,
        most: 2,
        least: 2,
        now,
        event: (word, place) => events.push([word, place]),
        open(listener: RoomListener) {
          attempts.push(time)
          let closed = false
          const connection = relay.connect({
            send: (message) =>
              pending.push(() => {
                if (closed) return
                listener.receive(message)
                if (message.type === 'split') expect(play.splitTick).toBe(message.tick)
                if (play.status) states.push(play.status)
              }),
            close: () => listener.closed(),
          })!
          function close() {
            closed = true
            connection.disconnect()
          }
          drop = () => {
            close()
            listener.closed()
          }
          return {
            send(message) {
              sent.push(message)
              if (now() < offlineUntil) pending.push(drop)
              else connection.receive(message)
            },
            close,
          }
        },
      },
    )
    return {
      play,
      states,
      events,
      attempts,
      sent,
      cut(ms: number) {
        offlineUntil = time + ms
        drop()
        flush()
      },
      step() {
        play.step((place) => {
          if (place !== play.lobby?.place) throw new Error('Not the local place')
          return { down: ((play.state?.tick ?? 0) + place) % 5 < 2 ? ['move'] : [], sticks: {} }
        })
      },
    }
  }
  const first = player()
  const second = player(secondGame)
  const a = first.play
  const b = second.play
  a.make()
  flush()
  const code = a.lobby!.code
  b.join(code)
  flush()
  function advance(ms: number) {
    time += ms
    relay.update()
    flush()
  }
  function start() {
    a.ready()
    b.ready()
    flush()
    expect(a.lobby).toMatchObject({ ready: true, count: 3, place: 0, code })
    advance(1000)
    expect(b.lobby).toMatchObject({ ready: true, count: 2, place: 1, code })
    advance(2000)
    expect(a.state?.tick).toBe(0)
    expect(b.state?.tick).toBe(0)
  }
  function frames(count: number, batch = 1) {
    for (let index = 1; index <= count; index++) {
      time += 17
      first.step()
      second.step()
      relay.update()
      if (index % batch === 0) flush()
    }
  }
  return { first, second, a, b, player, code, start, frames, advance, flush, now }
}

test('late inputs roll both peers back and both recordings replay identically in Node', () => {
  const { a, b, start, frames } = network()
  try {
    start()
    frames(600, 6)
    frames(1)
    expect(a.confirmed).toBeGreaterThanOrEqual(600)
    expect(a.rollbacks).toBeGreaterThan(0)
    expect(b.rollbacks).toBeGreaterThan(0)
    expect(a.state!.game.distance).toBeGreaterThan(0)
    a.leave()
    b.leave()
    expect(a.play()?.whole).toBe(true)
    expect(a.play()?.end).toEqual(b.play()?.end)
    execFileSync('node', [fileURLToPath(import.meta.resolve('./replay.ts'))], {
      input: JSON.stringify([a.play(), b.play()]),
    })
  } finally {
    a.leave()
    b.leave()
  }
})

test('both sides replace a split on capture or restore, and a third split keeps the unready room', () => {
  const { a, b, first, second, code, start, frames } = network()
  try {
    start()
    for (let split = 1; split <= 3; split++) {
      b.state!.game.distance = -10
      frames(30)
      if (split < 3) {
        for (const peer of [first, second]) {
          expect(peer.states.filter((word) => word === 'onlineSplit')).toHaveLength(split)
          expect(peer.events.at(-1)?.[0]).toBe('onlineTogether')
          expect(peer.play.status).toBeUndefined()
          expect(peer.play.splitTick).toBeUndefined()
        }
        frames(30)
        expect(a.play()?.end).toEqual(b.play()?.end)
      }
    }
    for (const play of [a, b]) {
      expect(play.dialog).toBe('onlineCannotKeep')
      play.ok()
      expect(play.dialog).toBeUndefined()
      expect(play.lobby).toMatchObject({ code, ready: false, waiting: false, count: 0 })
      expect(play.lobby?.places.map((seat) => seat.ready)).toEqual([false, false])
    }
    start()
  } finally {
    a.leave()
    b.leave()
  }
})

test('a refused saved token falls back to joining by code even if storage writes fail', () => {
  const error = new Error('Storage blocked')
  const blocked = () => {
    throw error
  }
  Object.assign(globalThis, { sessionStorage: { getItem: () => 'expired', setItem: blocked, removeItem: blocked } })
  try {
    const { a, b, second, code, start } = network([], 'match')
    try {
      expect(second.sent).toEqual([
        { type: 'join', protocol: 3, code, token: 'expired' },
        { type: 'join', protocol: 3, code },
      ])
      start()
      expect(b.lobby?.place).toBe(1)
    } finally {
      a.leave()
      b.leave()
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'sessionStorage')
  }
})

test('a reloaded tab reclaims the same place by code and forgets it on leave', () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  }
  Object.assign(globalThis, { sessionStorage: storage })
  const { a, b, second, player, code, start, frames, flush } = network([], 'match')
  const reloaded = player('match')
  const other = player('other')
  try {
    start()
    frames(12)
    const token = b.lobby!.token
    second.cut(1000)
    other.play.join(code)
    flush()
    expect(other.play.dialog).toBe('onlineRoomPlaying')
    reloaded.play.join(code)
    flush(() => !!reloaded.play.state)
    reloaded.step()
    expect(reloaded.play.state?.tick).toBe(0)
    flush()
    expect(reloaded.play.lobby?.place).toBe(1)
    expect(reloaded.play.lobby?.token).toBe(token)
    expect(reloaded.play.state?.tick).toBe(a.confirmed)
    for (let index = 0; index < 8; index++) {
      a.step(() => ({ down: [], sticks: {} }))
      reloaded.step()
      flush()
    }
    expect(reloaded.play.confirmed).toBeGreaterThan(12)
    expect(reloaded.play.play()?.end).toEqual(a.play()?.end)
    reloaded.play.leave()
    expect(data.size).toBe(0)
  } finally {
    other.play.leave()
    reloaded.play.leave()
    a.leave()
    b.leave()
    Reflect.deleteProperty(globalThis, 'sessionStorage')
  }
})

test('a five-second outage returns by token, a leave frees the place and a drop-in comes back', () => {
  const { a, b, first, second, code, start, frames, now, flush } = network()
  try {
    start()
    frames(60)
    const token = b.lobby!.token
    const cut = now()
    second.cut(5000)
    expect(b.status).toBe('onlineYouLostLine')
    expect(first.events).toEqual([['onlineLostLine', 1]])
    frames(300)
    expect(a.state!.players).toEqual([{ id: 0 }])
    expect(a.status).toBe('onlineWaitingFor')
    expect(a.waitingFor).toBe(1)
    frames(180)
    expect(second.attempts.slice(1).map((at) => at - cut)).toEqual([1003, 3009, 7021])
    expect(second.sent).toContainEqual({ type: 'join', protocol: 3, code, token })
    expect(first.events.at(-1)).toEqual(['onlineBack', 1])
    expect(b.status).toBeUndefined()
    expect(a.state!.players).toHaveLength(2)
    expect(a.play()?.end).toEqual(b.play()?.end)
    frames(60)
    expect(a.confirmed).toBeGreaterThan(400)
    expect(a.play()?.end).toEqual(b.play()?.end)
    first.events.length = 0
    b.leave()
    flush()
    expect(first.events).toEqual([['onlineLeft', 1]])
    frames(10)
    b.join(code)
    flush()
    expect(first.events.at(-1)).toEqual(['onlineBack', 1])
    frames(80)
    expect(a.play()?.end).toEqual(b.play()?.end)
  } finally {
    a.leave()
    b.leave()
  }
})

test('the held place expires, leaving one waiting player and a stale token that retries without typing', () => {
  const { a, b, first, second, start, frames, code, flush } = network()
  try {
    start()
    frames(10)
    const token = b.lobby!.token
    second.cut(65_000)
    frames(3710)
    expect(first.events).toEqual([
      ['onlineLostLine', 1],
      ['onlineLeft', 1],
    ])
    expect(a.dialog).toBe('onlineTooFew')
    a.ok()
    expect(a.lobby).toMatchObject({ code, ready: false, waiting: true, places: [{ place: 0, ready: false }] })
    expect(b.dialog).toBe('onlineCouldNotReturn')
    b.retry()
    flush()
    expect(b.dialog).toBe('onlineNoServer')
    frames(120)
    b.retry()
    flush()
    expect(second.sent.slice(-2)).toEqual([
      { type: 'join', protocol: 3, code, token },
      { type: 'join', protocol: 3, code },
    ])
    expect(b.lobby).toMatchObject({ code, place: 1, ready: false })
    expect(b.lobby?.token).not.toBe(token)
  } finally {
    a.leave()
    b.leave()
  }
})

test('wrong codes share one cooldown, then a full lobby and a running match give distinct answers', () => {
  const { a, b, player, start, code, flush, advance } = network()
  const extra = player().play
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      extra.join('ZZZZ')
      flush()
      expect(extra.dialog).toBe('onlineNoRoom')
      extra.ok()
    }
    extra.join(code)
    flush()
    expect(extra.dialog).toBe('onlineTooManyTries')
    advance(60_000)
    extra.join(code)
    flush()
    expect(extra.dialog).toBe('onlineRoomFull')
    start()
    extra.join(code)
    flush()
    expect(extra.dialog).toBe('onlineRoomPlaying')
  } finally {
    extra.leave()
    a.leave()
    b.leave()
  }
})

test('a silent peer gets half a second before a waiting state, cleared when input returns', () => {
  const { a, b, first, second, start, advance, flush } = network()
  try {
    start()
    for (let index = 0; index < 14; index++) first.step()
    expect(a.state!.tick).toBe(14)
    advance(499)
    first.step()
    expect(a.status).toBeUndefined()
    advance(1)
    first.step()
    expect(a.status).toBe('onlineWaitingFor')
    expect(a.waitingFor).toBe(1)
    for (let index = 0; index < 14; index++) second.step()
    flush()
    first.step()
    expect(a.status).toBeUndefined()
  } finally {
    a.leave()
    b.leave()
  }
})

test('waking, failure and retry keep the original code and allow cancellation', () => {
  let lost: () => void
  const sent: ClientMessage[] = []
  const play = createOnlinePlay(game, {
    most: 2,
    least: 1,
    now: () => 0,
    event: () => {},
    open(listener, notice) {
      lost = listener.closed
      notice('onlineWaking')
      return { send: (message) => sent.push(message), close: () => {} }
    },
  })
  play.join('ABCD')
  expect(play.dialog).toBe('onlineWaking')
  lost!()
  expect(play.dialog).toBe('onlineNoServer')
  play.retry()
  expect(sent).toEqual([
    { type: 'join', protocol: 3, code: 'ABCD' },
    { type: 'join', protocol: 3, code: 'ABCD' },
  ])
  play.leave()
  expect(play.dialog).toBeUndefined()
})

test('a quick return reuses relayed inputs before the quiet timer removes the player', () => {
  const { a, b, first, second, start, frames } = network()
  try {
    start()
    frames(60)
    second.cut(900)
    frames(180)
    expect(first.events).toEqual([
      ['onlineLostLine', 1],
      ['onlineBack', 1],
    ])
    expect(a.confirmed).toBeGreaterThan(120)
    expect(b.confirmed).toBeGreaterThan(120)
    const hash = second.sent.find((message) => message.type === 'hash' && message.tick === 120)
    expect(hash).toBeDefined()
    expect(first.sent).toContainEqual(hash!)
  } finally {
    a.leave()
    b.leave()
  }
})

test('only a stale return token permits a second join without a token', () => {
  const { a, b, second, start, frames, advance, flush } = network()
  try {
    start()
    second.cut(61_000)
    frames(3710)
    expect(b.dialog).toBe('onlineCouldNotReturn')
    a.leave()
    advance(600_001)
    const before = second.sent.length
    b.retry()
    flush()
    expect(b.dialog).toBe('onlineNoRoom')
    expect(second.sent).toHaveLength(before + 1)
  } finally {
    a.leave()
    b.leave()
  }
})

test('waiting names the held place before a lower empty place', () => {
  let time = 0
  let receive: RoomListener['receive']
  const play = createOnlinePlay(game, {
    most: 3,
    least: 2,
    now: () => time,
    event: () => {},
    open(listener) {
      receive = listener.receive
      return { send: () => {}, close: () => {} }
    },
  })
  const local = { place: 0, ready: true, connected: true }
  const other = { ...local, place: 2 }
  const room = { type: 'room', code: 'ABCD', token: 'held', place: 0, count: 0 } as const
  const step = () => play.step(() => ({ down: [], sticks: {} }))
  try {
    play.make()
    receive!({ ...room, places: [local, other] })
    receive!({ type: 'start', most: 3, here: [0, 2], seed: 1 })
    receive!({ ...room, places: [local, { ...other, connected: false }] })
    step()
    time = 500
    step()
    expect(play.waitingFor).toBe(2)
    receive!({ ...room, places: [local] })
    step()
    expect(play.waitingFor).toBe(1)
    receive!({ type: 'split', tick: 3 })
    expect(play.splitTick).toBe(3)
    receive!({ type: 'ended', why: 'onlineTooFew' })
    expect(play.splitTick).toBeUndefined()
  } finally {
    play.leave()
  }
})

test('both peers resume at the same portal tick with the same recording after a slow load', async () => {
  const slow = Promise.withResolvers<void>()
  const shown: string[] = []
  const prepare =
    (disk: Promise<void>): PrepareLoad =>
    async (id) => {
      await disk
      return { activate: () => shown.push(id), release() {} }
    }
  const { first, second, a, b, start, frames, advance, flush } = network([
    prepare(Promise.resolve()),
    prepare(slow.promise),
  ])
  try {
    start()
    frames(9, 3)
    await Promise.resolve()
    await Promise.resolve()
    flush()
    const before = a.play()
    expect(before?.end.tick).toBe(4)
    expect(a.state?.tick).toBe(4)
    expect(b.state?.tick).toBe(4)
    advance(40000)
    frames(10)
    expect(a.play()).toEqual(before)
    expect(b.play()?.end).toEqual(before?.end)
    expect(first.sent.concat(second.sent).some((item) => item.type === 'hold' && item.tick === 4)).toBe(true)
    slow.resolve()
    await Promise.resolve()
    await Promise.resolve()
    flush()
    frames(40)
    expect(shown).toEqual(['yard', 'yard'])
    expect(a.confirmed).toBeGreaterThan(30)
    expect(a.play()).toEqual(b.play())
  } finally {
    a.leave()
    b.leave()
  }
})

const prepareImmediately: PrepareLoad = async () => ({ activate() {}, release() {} })

test('a returning seat learns whether the room resumed while its line was down', async () => {
  const slow = Promise.withResolvers<void>()
  const { a, b, second, start, frames, advance, flush } = network([
    prepareImmediately,
    async (id) => {
      await slow.promise
      return prepareImmediately(id)
    },
  ])
  try {
    start()
    frames(6)
    await Promise.resolve()
    flush()
    expect(a.confirmed).toBe(4)
    second.cut(4000)
    advance(4000)
    frames(3)
    expect(a.confirmed).toBeGreaterThan(4)
    slow.resolve()
    await new Promise<void>((resolve) => setImmediate(resolve))
    flush()
    frames(50)
    expect(b.confirmed).toBeGreaterThan(30)
    expect(b.play()?.end).toEqual(a.play()?.end)
  } finally {
    a.leave()
    b.leave()
  }
})
