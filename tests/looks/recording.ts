import {
  hashState,
  newState,
  recordPlay,
  step,
  type State,
  type Play,
  type Game,
  type SimulationHost,
} from '../../packages/core/src/index.ts'
import type { lanternYard } from '../../packages/sample-3d/src/game.ts'
type Progress =
  ReturnType<typeof lanternYard> extends import('../../packages/core/src/index.ts').GameDefinition<infer Value>
    ? Value
    : never
type Yard = Game<Progress>
type Player = State<Progress>
export function record(game: Yard, own: SimulationHost) {
  const recording = recordPlay(game, { players: 1, seed: 17 }, undefined, own)
  const hashes = Array.from({ length: 91 }, (_, tick) =>
    hashState(recording.push([{ down: [], sticks: { move: [0, tick < 39 ? -1 : 0] } }])),
  )
  return { play: recording.finish(), hashes }
}
export function replay(
  game: Yard,
  own: SimulationHost,
  play: Play,
  frame: (state: Player, name: string, tier: 1 | 2 | 3) => void,
) {
  return (['vintage', 'modern', 'modern', 'modern', 'switch'] as const).map((mode, index) => {
    const tier = ([1, 1, 2, 3, 1] as const)[index]!
    let state = newState(game, { players: play.players, seed: play.seed }, own)
    const hashes = []
    for (const [length, inputs] of play.runs)
      for (let tick = 0; tick < length; tick++) {
        state = step(game, state, structuredClone(inputs))
        const name = mode === 'switch' ? (Math.floor(state.tick / 30) % 2 ? 'modern' : 'vintage') : mode
        if (state.tick === 1 || state.tick % 30 === 0) frame(state, name, tier)
        if (Object.keys(state.game).some((key) => /look|tier|exposure|history/i.test(key)))
          throw Error('Rendering in game state')
        hashes.push(hashState(state))
      }
    return hashes
  })
}
