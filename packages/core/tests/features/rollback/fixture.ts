import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
import {
  type Game,
  type PlayerInput,
  createSimulationHost,
  createRollbackSession,
  hashState,
  loadGame,
  newState,
  step,
} from '../../../src/index.ts'
import { mementoOf, restoreMemento } from '../../../src/replay/memento.ts'
import { forAll } from '../../lib/property.ts'

const folder = resolve('packages', process.argv[2] ?? '')
const { game }: { game: Game<unknown> } = await import(resolve(folder, 'src/game.ts'))
const own = createSimulationHost()
const loaded = await loadGame(
  async (path) => (await Bun.file(resolve(folder, 'public', path)).text()).replaceAll('__ID__', 'starter'),
  own,
)
assert(loaded.ok)
const players = folder.endsWith('test-game') ? 2 : 1
const cases = 50
forAll((dice, seed) => {
  const inputs = Array.from({ length: 180 }, () =>
    Array.from({ length: players }, (): PlayerInput => ({
      down: dice.int(2) ? ['jump'] : [],
      sticks: { move: [dice.int(3) - 1, dice.int(3) - 1] },
    })),
  )
  const cut = dice.int(inputs.length)
  let state = newState(game, { players, seed }, own)
  for (const row of inputs.slice(0, cut)) state = step(game, state, row)
  const saved = mementoOf(state, own)
  for (const row of inputs.slice(cut)) state = step(game, state, row)
  const expected = hashState(state)
  state = restoreMemento(saved, own)
  for (const row of inputs.slice(cut)) state = step(game, state, row)
  assert.equal(hashState(state), expected)
}, cases)
console.log(`${cases} restores matched`)

const idle = (): PlayerInput => ({ down: [], sticks: {} })
if (players === 2) {
  const times: number[] = []
  for (let sample = 0; sample < 50; sample++) {
    const session: ReturnType<typeof createRollbackSession<unknown>> = createRollbackSession(
      game,
      { players, seed: sample },
      { place: 0, context: own },
    )
    for (let tick = 0; tick < 14; tick++) session.advance(idle)
    session.receive({ type: 'inputs', place: 1, at: 0, from: 2, list: [{ down: ['jump'], sticks: { move: [1, 0] } }] })
    const before = performance.now()
    session.advance(idle)
    times.push(performance.now() - before)
    assert.equal(session.rollbacks, 1)
    assert.equal(session.state.tick, 15)
  }
  times.sort((first, second) => first - second)
  console.log(
    `Bun test game, 12 corrections + 1 tick (4 ms target): median ${times[25]?.toFixed(2)} ms, max ${times.at(-1)?.toFixed(2)} ms`,
  )
}
