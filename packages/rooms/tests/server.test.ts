import { expect, test } from 'bun:test'
import { Client } from '@colyseus/sdk'
import { startRoomServer } from '../src/index.ts'
import { type ClientMessage, type ServerMessage, serverMessage } from '../src/protocol.ts'
import { inputs, saved } from './fixtures.ts'

async function connect(url: string) {
  const room = await new Client(url).joinOrCreate('rooms')
  room.reconnection.enabled = false
  const pending: ServerMessage[] = []
  let changed = Promise.withResolvers<void>()
  room.onMessage('message', (value: unknown) => {
    pending.push(serverMessage.parse(value))
    changed.resolve()
    changed = Promise.withResolvers()
  })
  async function next<Kind extends ServerMessage['type']>(
    type: Kind,
    match: (entry: Extract<ServerMessage, { type: Kind }>) => boolean = () => true,
  ): Promise<Extract<ServerMessage, { type: Kind }>> {
    const index = pending.findIndex(
      (entry) => entry.type === type && match(entry as Extract<ServerMessage, { type: Kind }>),
    )
    if (index >= 0) return pending.splice(0, index + 1).at(-1) as Extract<ServerMessage, { type: Kind }>
    await changed.promise
    return next(type, match)
  }
  return { send: (message: ClientMessage) => room.send('message', message), next, leave: () => room.leave() }
}

test('local WebSockets carry a match through a lost line, resync and both endings', async () => {
  let time = 0
  const server = await startRoomServer({ port: 0, now: () => time, delayMs: 10 })
  const url = 'http://127.0.0.1:' + server.port
  try {
    expect(await (await fetch(url + '/health')).text()).toBe('ok')
    const first = await connect(url)
    const second = await connect(url)
    const extra = await connect(url)
    first.send({ type: 'make', least: 2, most: 2 })
    const { code } = await first.next('room')
    second.send({ type: 'join', code })
    const { token } = await second.next('room')
    extra.send({ type: 'join', code })
    expect((await extra.next('refused')).why).toBe('onlineRoomFull')
    first.send({ type: 'ready' })
    second.send({ type: 'ready' })
    await first.next('room', (entry) => entry.count === 3)
    time += 3000
    const start = await first.next('start')
    expect(start.here).toEqual([0, 1])
    expect(await second.next('start')).toEqual(start)
    time += 2000
    first.send(inputs(2))
    expect(await second.next('inputs')).toEqual({ ...inputs(2), place: 0 })
    await second.leave()
    await first.next('room', (entry) => entry.places[1]?.connected === false)
    time += 1000
    expect((await first.next('idle')).place).toBe(1)
    expect((await first.next('gone')).place).toBe(1)
    const back = await connect(url)
    back.send({ type: 'join', code, token })
    expect(await back.next('start')).toEqual(start)
    expect((await first.next('back')).place).toBe(1)
    await first.next('capture')
    first.send({ type: 'memento', memento: saved(2) })
    expect((await back.next('resync')).inputs.map((entry) => entry.type)).toEqual(['inputs', 'idle', 'gone', 'back'])
    async function split(tick: number) {
      first.send({ type: 'hash', tick, hash: 'a' })
      back.send({ type: 'hash', tick, hash: 'b' })
      if (tick === 90) return
      expect((await back.next('split')).tick).toBe(tick)
      await first.next('capture')
      first.send({ type: 'memento', memento: saved(tick) })
      expect((await back.next('resync')).memento).toEqual(saved(tick))
    }
    await split(30)
    await split(60)
    await split(90)
    expect((await first.next('ended')).why).toBe('onlineCannotKeep')
    // Two active sockets acknowledge each clock step while the third place is held.
    first.send({ type: 'leave' })
    first.send({ type: 'make', least: 3, most: 3 })
    const nextCode = (await first.next('room', (entry) => entry.places.length === 1)).code
    back.send({ type: 'leave' })
    back.send({ type: 'join', code: nextCode })
    extra.send({ type: 'join', code: nextCode })
    await first.next('room', (entry) => entry.places.length === 3)
    for (const player of [first, back, extra]) player.send({ type: 'ready' })
    await first.next('room', (entry) => entry.count === 3)
    time += 3000
    await extra.next('start')
    await extra.leave()
    async function play(tick: number): Promise<void> {
      time += 2000
      first.send(inputs(tick))
      back.send(inputs(tick))
      await Promise.all([first.next('inputs'), back.next('inputs')])
      if (tick < 32) return play(tick + 1)
    }
    await play(2)
    // Cross holdMs after both acknowledgements so the server cannot end the game mid-tick.
    time += 2000
    expect((await first.next('ended')).why).toBe('onlineTooFew')
    expect(
      (
        await first.next(
          'room',
          (entry) =>
            entry.code === nextCode && entry.places.length === 2 && entry.places.every((place) => !place.ready),
        )
      ).count,
    ).toBe(0)
    await Promise.all([first.leave(), back.leave()])
  } finally {
    await server.close()
  }
}, 15000)
