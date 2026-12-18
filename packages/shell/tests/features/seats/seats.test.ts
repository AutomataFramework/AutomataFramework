import { expect, test } from 'bun:test'
import { createSeats, leaveTime } from '../../../src/features/seats/seats.ts'

const pad = { pad: 2 }
const keys = { keys: 0 }
function lobby(options: Partial<Parameters<typeof createSeats>[0]> = {}) {
  let time = 0
  const seats = createSeats({ least: 2, most: 4, ...options }, () => time)
  return {
    ...seats,
    after(milliseconds: number) {
      time += milliseconds
      return seats.read()
    },
  }
}

test('the opener takes Player 1 and mouse shares the first key set', () => {
  const game = lobby({ opening: pad })
  game.press(keys)
  game.press({ mouse: true })
  expect(game.read().seats).toEqual([pad, { ...keys, mouse: true }, null, null])
  expect(game.read().ready).toBe(1)
  expect(game.back(keys)).toBe(false)
  expect(game.back({ keys: 1 })).toBe(true)
  expect(game.back()).toBe(true)
})

test('every taken place must be ready and the minimum met before 3, 2, 1 and start', () => {
  const game = lobby({ opening: pad })
  game.press(pad)
  expect(game.after(4000).start).toBe(false)
  game.press(keys)
  expect(game.read().count).toBe(0)
  game.press(keys)
  expect(game.read().count).toBe(3)
  expect(game.after(1000).count).toBe(2)
  expect(game.after(1000).count).toBe(1)
  expect(game.after(999).start).toBe(false)
  expect(game.after(1).start).toBe(true)
  game.press(keys)
  expect(game.read().start).toBe(true)
})

test('taking Ready back, joining and leaving interrupt the countdown', () => {
  const game = lobby({ opening: pad, least: 1 })
  game.press(pad)
  game.after(2000)
  game.press(pad)
  expect(game.after(1000).count).toBe(0)
  game.press(pad)
  game.press(keys)
  expect(game.read().count).toBe(0)
  game.press(keys)
  game.after(2900)
  game.down(keys)
  expect(game.after(leaveTime / 2).places[1]?.held).toBe(0.5)
  expect(game.after(leaveTime / 2).count).toBe(3)
  game.release(keys)
  expect(game.read().seats[1]).toBeNull()
  game.press({})
  expect(game.read().seats[1]).toEqual({})
})

test('release before the ring fills toggles Ready once, a full hold leaves', () => {
  const game = lobby()
  game.down(pad)
  game.release(pad)
  game.down(pad)
  game.after(leaveTime - 1)
  game.release(pad)
  expect(game.read().ready).toBe(1)
  game.down(pad)
  game.after(leaveTime)
  game.release(pad)
  expect(game.read().seats[0]).toBeNull()
})

test('a second touch on an open place only hints for three seconds, a fifth device sees full', () => {
  const game = lobby({ opening: {} })
  game.press({}, true)
  expect(game.after(2999)).toMatchObject({ status: 'joinOtherWay', canTouch: false, ready: 0 })
  expect(game.after(1).status).toBeUndefined()
  for (const device of [pad, keys, { pad: 0 }, { pad: 1 }]) game.press(device)
  expect(game.read().status).toBe('gameFull')
  expect(game.read().seats[3]).toEqual({ pad: 0 })
  expect(game.after(3000).status).toBeUndefined()
})

test('Continue matches pads and keys first, then saved places, then gaps', () => {
  const game = lobby({ saved: [{ pad: 1 }, null, pad, keys] })
  game.press(pad)
  game.press(keys)
  game.press({})
  game.press({ keys: 1 })
  expect(game.read().seats).toEqual([{}, { keys: 1 }, pad, { ...keys, mouse: true }])
})

test('untaken saved players sit out during the count and are away at start', () => {
  const game = lobby({ least: 1, saved: [null, pad, keys] })
  expect(game.read().places[2]?.action).toBe('take')
  game.press(pad)
  game.press(pad)
  expect(game.read().places[2]?.action).toBe('sitsOut')
  expect(game.after(3000)).toMatchObject({ start: true, seats: [null, pad, null, null] })
})

test('Players restores a pad or lets a free device take over without starting a count', () => {
  const game = lobby({ playing: [{}, pad] })
  game.unplug(2)
  expect(game.read()).toMatchObject({ status: 'tooFewPlayers', canResume: false })
  expect(game.read().places[1]?.action).toBe('takeOver')
  game.reconnect(2)
  expect(game.read()).toMatchObject({ ready: 2, canResume: true, count: 0 })
  game.unplug(2)
  game.press({ pad: 3 })
  game.reconnect(2)
  expect(game.read().seats).toEqual([{}, { pad: 3 }, null, null])
})

test('Resume without Player 2 leaves their place away when enough players remain', () => {
  const game = lobby({ playing: [{}, pad, { keys: 1 }] })
  game.unplug(2)
  expect(game.read()).toMatchObject({ canResume: true, resumeWithout: 2, seats: [{}, null, { keys: 1 }, null] })
})

test('unplugging while counting restarts the full count and leaves an open place', () => {
  const game = lobby({ least: 1, opening: keys })
  game.press(pad)
  game.press(keys)
  game.press(pad)
  game.after(2900)
  game.unplug(2)
  expect(game.after(100)).toMatchObject({ count: 3, start: false })
  expect(game.read().places[1]?.action).toBe('tapToJoin')
})
test('a mouse-only save matches the mouse and shares its place with the first key set', () => {
  const game = lobby({ saved: [{}, { mouse: true }] })
  game.press(keys)
  expect(game.read().seats[1]).toEqual({ keys: 0, mouse: true })
  game.press({ mouse: true })
  expect(game.read().ready).toBe(1)
})
