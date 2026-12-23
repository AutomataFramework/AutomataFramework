import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  hashState,
  isDown,
  newState,
  playersJoined,
  playersLeft,
  random,
  recordPlay,
  replayPlay,
  step,
} from '../../../src/index.ts'
import { forAll } from '../../lib/property.ts'

type G = { x: number; dice: number[] }
const game: Game<G> = {
  init: () => ({ x: 0, dice: [] }),
  update(state, _inputs, simulation) {
    if (isDown(simulation, 'right')) state.game.x += 1
    if (isDown(simulation, 'jump')) state.game.dice.push(Math.floor(random(simulation) * 100))
    return state
  },
}
const none: Inputs = [{ down: [], sticks: {} }]
const right: Inputs = [{ down: ['right'], sticks: {} }]
const jump: Inputs = [{ down: ['right', 'jump'], sticks: {} }]

test('hashState does not care about key order, and tells different states apart', () => {
  const a = newState(game, { players: 1, seed: 1 })
  const b = JSON.parse(JSON.stringify(a))
  b.game = { dice: [], x: 0 }
  expect(hashState(a)).toBe(hashState(b))
  expect(hashState(a)).toMatch(/^[0-9a-f]{16}$/)
  b.game.x = 1
  expect(hashState(a)).not.toBe(hashState(b))
})

test('hashState gives the known FNV-1a value for a known text', () => {
  // FNV-1a 64 of the JSON text `1` (the byte 0x31).
  expect(hashState(1 as never)).toBe('af63ac4c86019afc')
})

test('a recorded play has the plan shape, and repeats are packed into runs', () => {
  const rec = recordPlay(game, { players: 1, seed: 5 }, { game: 'my-game', build: 'abc' })
  for (let i = 0; i < 4; i += 1) rec.push(none)
  for (let i = 0; i < 3; i += 1) rec.push(right)
  const play = rec.finish()
  expect(play).toMatchObject({ format: 1, game: 'my-game', build: 'abc', seed: 5, players: 1 })
  expect(play.runs).toEqual([
    [4, none],
    [3, right],
  ])
  expect(play.end.tick).toBe(7)
})

test('property: replaying a recorded play gives the same hash, ten times', () => {
  forAll((dice) => {
    const seed = dice.int(1_000_000)
    const rec = recordPlay(game, { players: 1, seed })
    let live = newState(game, { players: 1, seed })
    for (let i = dice.int(60); i >= 0; i -= 1) live = rec.push(dice.pick([none, right, jump]))
    const play = rec.finish()
    expect(play.end.hash).toBe(hashState(live))
    for (let n = 0; n < 10; n += 1) {
      const replayed = replayPlay(game, JSON.parse(JSON.stringify(play)))
      expect(replayed.hash).toBe(play.end.hash)
      expect(replayed.same).toBe(true)
    }
  }, 500)
})

test('a play that does not fit the game says same: false', () => {
  const rec = recordPlay(game, { players: 1, seed: 5 })
  rec.push(jump)
  rec.push(jump)
  const play = rec.finish()
  const other: Game<G> = { ...game, update: (state) => state }
  expect(replayPlay(other, play).same).toBe(false)
})

test('a play from a newer format is not replayed', () => {
  const rec = recordPlay(game, { players: 1, seed: 5 })
  rec.push(right)
  const play = { ...rec.finish(), format: 2 }
  expect(replayPlay(game, play as never).same).toBe(false)
})

test('the inputs are copied when pushed, so later changes to them do not change the play', () => {
  const rec = recordPlay(game, { players: 1, seed: 5 })
  const mine: Inputs = [{ down: ['right'], sticks: {} }]
  rec.push(mine)
  mine[0]?.down.push('jump')
  expect(rec.finish().runs).toEqual([[1, right]])
})

test('step and recordPlay agree on the state', () => {
  const rec = recordPlay(game, { players: 1, seed: 3 })
  const live = newState(game, { players: 1, seed: 3 })
  const afterStep = step(game, live, jump)
  expect(hashState(rec.push(jump))).toBe(hashState(afterStep))
})

// A game in episodes: what it starts with depends on the episode and on what the episode before handed on.
type E = { x: number; from: string; bonus: number }
const episodic: Game<E> = {
  init: (start) => ({ x: 0, from: start.episode ?? 'none', bonus: (start.carried as { stars?: number })?.stars ?? 0 }),
  update(state, _inputs, simulation) {
    if (isDown(simulation, 'right')) state.game.x += 1 + state.game.bonus
    return state
  },
}

test('property: a play of a later episode, with what it carried, replays to the same end', () => {
  forAll((dice) => {
    const start = { players: 1, seed: dice.int(1_000_000), episode: 'two', carried: { stars: dice.int(5) + 1 } }
    const rec = recordPlay(episodic, start)
    let live = newState(episodic, start)
    for (let i = dice.int(40); i >= 0; i -= 1) live = rec.push(dice.pick([none, right]))
    const play = JSON.parse(JSON.stringify(rec.finish()))
    expect(play).toMatchObject({ episode: 'two', carried: start.carried })
    const again = replayPlay(episodic, play)
    expect(again.state.game).toEqual(live.game)
    expect(again.same).toBe(true)
  }, 200)
})

test('a play of a game not in episodes is written as it always was', () => {
  const play = recordPlay(game, { players: 1, seed: 5 }).finish()
  expect(Object.keys(play).toSorted()).toEqual(['build', 'end', 'format', 'game', 'id', 'players', 'runs', 'seed'])
})

test('a full starting list is omitted and gives the same state and format 1 recording as before', () => {
  const original = recordPlay(game, { players: 1, seed: 5 })
  const state = JSON.stringify(original.push(right))
  const play = JSON.stringify(original.finish())
  const explicit = recordPlay(game, { players: 1, seed: 5, here: [0] })
  expect(JSON.stringify(explicit.push(right))).toBe(state)
  expect(JSON.stringify(explicit.finish())).toBe(play)
})

test('the join at tick 120 and departure at tick 300 replay from the original places', () => {
  const multiplayer: Game<{ changes: string[] }> = {
    init: (start) => ({ changes: [`start ${start.here?.join(',')}`] }),
    update(state, _inputs, simulation) {
      for (const id of playersJoined(simulation)) state.game.changes.push(`${state.tick} joined ${id}`)
      for (const id of playersLeft(simulation)) state.game.changes.push(`${state.tick} left ${id}`)
      return state
    },
  }
  const record = (joins: boolean) => {
    const here = [0, 2]
    const recorder = recordPlay(multiplayer, { players: 3, here, seed: 7 })
    here.push(1)
    const idle = { down: [], sticks: {} }
    const away = { ...idle, away: true as const }
    for (let tick = 0; tick < 360; tick += 1)
      recorder.push([tick < 300 ? idle : away, joins && tick >= 120 ? idle : away, idle])
    return recorder.finish()
  }
  const play = record(true)
  expect(play.format).toBe(1)
  expect(play.here).toEqual([0, 2])
  expect(play.runs.map(([ticks]) => ticks)).toEqual([120, 180, 60])
  expect(play.end.hash).not.toBe(record(false).end.hash)
  for (let repeat = 0; repeat < 3; repeat += 1) {
    const replay = replayPlay(multiplayer, JSON.parse(JSON.stringify(play)))
    expect(replay.same).toBe(true)
    expect(replay.state.game.changes).toEqual(['start 0,2', '120 joined 1', '300 left 0'])
    expect(replay.state.players).toEqual([{ id: 1 }, { id: 2 }])
  }
})

test('New Game+ replays from a copy of its kept items and cycle', () => {
  const cycleGame: Game<{ score: number }> = {
    init: ({ plus }) => ({ score: plus ? plus.cycle + Number(plus.kept) : 0 }),
    update: (state) => state,
  }
  const start = { players: 1, seed: 7 }
  const plus = { cycle: 2, kept: 5 }
  const play = recordPlay(cycleGame, { ...start, plus }).finish()
  plus.kept = 9
  expect(play.plus).toEqual({ cycle: 2, kept: 5 })
  expect(replayPlay(cycleGame, JSON.parse(JSON.stringify(play))).same).toBe(true)
  delete play.plus
  expect(replayPlay(cycleGame, play).same).toBe(false)
  const plain = recordPlay(cycleGame, start).finish()
  expect(plain).not.toHaveProperty('plus')
  expect(replayPlay(cycleGame, plain).same).toBe(true)
})
