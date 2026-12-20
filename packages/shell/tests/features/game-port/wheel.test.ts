import { test, expect } from 'bun:test'
import { createContext, createFeed, release, type Inputs } from '@automataframework/core'
import { createPauseHolders } from '../../../src/features/pause-holders/holders.ts'
import { commandFeed } from '../../../src/features/play-input/commands.ts'
import { speedOf } from '../../../src/features/speed/speed.ts'
import { wheelInput } from '../../../src/features/wheel-input/wheel.ts'
import { badgeClock, defaults } from '../../../src/features/hud-show/show.ts'
import { createEvents } from '../../../src/features/bus/bus.ts'

for (const online of [true, false]) {
  for (const play of ['slow', 'hold'] as const) {
    test(`B38 · wheel gates gameplay and respects ${play}, online ${online}`, () => {
      const own = createContext()
      const holders = createPauseHolders()
      const feed = commandFeed(createFeed(), { own, holders })
      const file = { format: 1 as const, id: 'bag', kind: 'select' as const, tabs: [], wheel: { items: 'pack', play } }
      let opens = 0
      const wheel = wheelInput(
        feed,
        holders,
        () => online,
        () => 1,
        () => file,
        () => opens++,
      )
      const other = { down: ['jump'], sticks: {} }
      const inputs: Inputs = [other, { down: ['wheel'], sticks: { move: [1, 0] } }]
      feed.watch((now) => wheel.read(now[1]?.down.includes('wheel') ? 1 : undefined, now))
      wheel.listen(
        () => {},
        (owner) => feed.enqueue(owner, { name: 'items.use', params: { id: 'bread' } }),
      )
      const active = online || play === 'slow'
      const idle = { down: [], sticks: {} }
      expect(feed.next(() => inputs)).toEqual([active ? other : idle, idle])
      expect(holders.free()).toBe(online || play === 'slow')
      expect(
        speedOf({ wheel: wheel.speed(), slow: 0.5, lessMotion: true, gameSpeed: 100, replay: null, debug: 1 }),
      ).toBe(online || play === 'hold' ? 1 : 0.25)
      expect(feed.next(() => inputs)[1]?.sticks).toEqual({})
      expect(opens).toBe(1)
      expect(feed.next(() => [other, other])).toEqual([
        active ? other : idle,
        { down: [], sticks: {}, commands: [{ name: 'items.use', params: { id: 'bread' } }] },
      ])
      expect(feed.next(() => [other, other])).toEqual([other, other])
      expect(wheel.speed()).toBe(1)
      expect(holders.free()).toBe(true)
      release(own)
    })
  }
}

test('B35 · Always on holds the badge across quiet ticks', () => {
  const share = badgeClock(createEvents())
  expect(share('5', 0, 0, 1, defaults.badge)).toBe(1)
  expect(share('5', 300, 0, 1, defaults.badge)).toBe(1)
  expect(share('5', 301, 1, 0, defaults.badge)).toBe(0)
})
