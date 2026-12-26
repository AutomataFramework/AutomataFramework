import { expect, test } from 'bun:test'
import { defineGame, hostSuite, memoryHost, recordPlay, replayPlay } from '../../../src/index.ts'

test('the memory host conforms and reports screen changes until detached', async () => {
  await hostSuite(memoryHost)
  const { screen } = memoryHost()
  const full: boolean[] = []
  const stop = screen.onChange(() => full.push(screen.full))
  await screen.setFull(true)
  stop()
  await screen.setFull(false)
  expect(full).toEqual([true])
})

test('a format 1 play freezes the initial inventory and replays without a store', async () => {
  const items = ['key']
  const host = memoryHost({ owned: items })
  items.push('late')
  const owned = await host.store!.owned()
  const game = defineGame({ start: (start) => ({ unlocked: start.owned?.includes('key') ?? false }) })
  const play = recordPlay(game, { seed: 4, players: 1, owned }).finish()
  expect(play.owned).toEqual(['key'])
  expect(play.format).toBe(1)
  expect(replayPlay(game, play).same).toBe(true)
  const earlier = recordPlay(game, { seed: 4, players: 1 }).finish()
  expect(earlier).not.toHaveProperty('owned')
  expect(replayPlay(game, earlier).same).toBe(true)
  expect(earlier.end.hash).not.toBe(play.end.hash)
})
