import { expect, test } from 'bun:test'
import { createSimulationHost, hashState, isDown, recordPlay, replayPlay } from '@automataframework/core'
import { module2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'
import { loadPhysics2D } from '../src/2d.ts'
import { course } from './fixtures/capsule-2d/game.ts'

test('a recorded side-view run preserves every hash with the lighting module', async () => {
  const game = course(await loadPhysics2D(), {
    mode: 'sideView',
    input(simulation) {
      const jump = isDown(simulation, 'jump')
      return { jumpPressed: jump, jumpHeld: jump, direction2D: { x: isDown(simulation, 'right') ? 1 : 0, y: 0 } }
    },
  })
  const plain = { ...game, modules: [module2D(), ...game.modules!] }
  const lit = { ...plain, modules: [...plain.modules, lightModule2D()] }
  const start = { seed: 13, players: 1 }
  using first = createSimulationHost()
  using second = createSimulationHost()
  const recording = recordPlay(plain, start, undefined, first)
  const hashes = []
  for (let tick = 0; tick < 180; tick++) {
    const down = tick < 115 ? ['right'] : []
    if (tick === 42) down.push('jump')
    hashes.push(hashState(recording.push([{ down, sticks: {} }])))
  }
  const play = recording.finish()
  const replay = recordPlay(lit, start, undefined, second)
  const actual = []
  for (const [count, inputs] of play.runs)
    for (let tick = 0; tick < count; tick++) actual.push(hashState(replay.push(inputs)))
  expect(actual).toEqual(hashes)
  expect(replay.finish().end).toEqual(play.end)
  expect(replayPlay(lit, play, second).same).toBe(true)
})
