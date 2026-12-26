import { test, expect } from 'bun:test'
import { hashState, hostOf, trait } from '@automataframework/core'
import { previewRoom } from '../../../src/live/preview-room.ts'
import { game } from './game.ts'

async function preview(seed: number, lossShare: number) {
  using room = await previewRoom({ players: 2, delayTicks: 6, lossShare, seed, game })
  const [first, second] = room.clients
  const trace: number[] = []
  for (let tick = 0; tick < 90; tick++) {
    room.step([0, 1].map((place) => ({ down: tick % (place + 2) === 0 ? ['move'] : [], sticks: {} })))
    trace.push(first.confirmed!)
  }
  room.flush()
  expect(first.confirmed).toBe(90)
  expect(second.confirmed).toBe(90)
  expect(first.state!.game).toEqual({ distance: 104 })
  const hash = hashState(first.state!)
  expect(hashState(second.state!)).toBe(hash)
  expect(first.play()!.end.hash).toBe(hash)
  expect(second.play()!.end.hash).toBe(hash)
  expect(first.rollbacks).toBeGreaterThan(0)
  room.close()
  room.close()
  room.step()
  expect(first.state).toBeUndefined()
  expect(second.state).toBeUndefined()
  return { hash, trace, dropped: room.dropped }
}
test('two previews reproduce packet loss, corrections and the same confirmed game', async () => {
  const first = await preview(21, 0.15)
  expect(first.dropped).toBeGreaterThan(0)
  expect(await preview(21, 0.15)).toEqual(first)
  expect((await preview(22, 0.15)).trace).not.toEqual(first.trace)
  expect((await preview(21, 0)).dropped).toBe(0)
})

test('a preview releases both worlds even when starting the second game fails', async () => {
  const piece = trait('piece', { side: 1 })
  const marker = Symbol('player')
  const hosts: ReturnType<typeof hostOf>[] = []
  await expect(
    previewRoom({
      players: 2,
      delayTicks: 0,
      lossShare: 0,
      seed: 17,
      game: {
        traits: [piece],
        start(_, simulation) {
          const host = hostOf(simulation.state)
          hosts.push(host)
          host.parts.set(marker, true)
          simulation.spawn(piece({ side: hosts.length }))
          if (hosts.length === 2) throw Error('second player failed')
          return {}
        },
      },
    }),
  ).rejects.toThrow('second player failed')
  expect(hosts).toHaveLength(2)
  for (const host of hosts) expect(host.parts.has(marker)).toBe(false)
})
