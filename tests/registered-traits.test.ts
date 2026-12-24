import { expect, test } from 'bun:test'
import { type Inputs, hashState, newState, restoreState, serialize, step } from '@automataframework/core'
import { games, openGame } from './lib/headless-games.ts'

const idle: Inputs = [{ down: [], sticks: {} }]

test.each(games)(
  '%s lists every trait it uses: 300 ticks, a save and a load',
  async (name) => {
    const { game, ...opened } = await openGame(name)
    using host = opened.host
    let state = newState(game, { players: 1, seed: 17 }, host)
    for (let tick = 0; tick < 300; tick++) state = step(game, state, idle)
    expect(state.tick).toBe(300)
    const saved = JSON.parse(JSON.stringify(serialize(state)))
    const hash = hashState(state)
    const back = restoreState<unknown>(saved, host)
    if (!back.ok) throw Error('The save holds an unknown trait: ' + back.missing)
    expect(hashState(back.state)).toBe(hash)
    expect(step(game, back.state, idle).tick).toBe(301)
  },
  30_000,
)
