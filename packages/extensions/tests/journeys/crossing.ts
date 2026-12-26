import {
  gameTick,
  createEngine,
  createRuleManager,
  createSimulation,
  step,
  serialize,
  restoreState,
  hashState,
} from '@automataframework/core'
import { createSequenceRunner } from '../../src/entries/sequences.ts'
import { createSkipHold, stepSkipHold, skippableRun } from '../../src/ui-tips/hold.ts'

export async function crossing() {
  const director = createSequenceRunner(
    createRuleManager(),
    [
      {
        format: 3,
        kind: 'sequence',
        id: 'bridge',
        skippable: true,
        steps: [
          { id: 'start', type: 'wait', ticks: 1 },
          {
            id: 'ask',
            type: 'block',
            skippable: false,
            steps: [{ id: 'pick', type: 'say', talk: 'guide', card: 'where' }],
          },
          { id: 'end', type: 'wait', ticks: 90 },
        ],
      },
    ],
    [
      {
        format: 1,
        kind: 'dialogue',
        id: 'guide',
        cards: [{ id: 'where', lines: [{ words: 'Which way?', choices: [{ words: 'River' }, { words: 'Hill' }] }] }],
      },
    ],
  )
  const { plan, content } = await createEngine().add(director).build()
  const game = createSimulation(plan, content, { players: 1, seed: 7 })
  director.start(game, 'bridge')
  step(game, [])
  const data = () => game.shared(director.state)
  let hold = createSkipHold()
  let down = false
  function update(now: number) {
    const running = !!skippableRun(data().sequences, 0, () => true)
    const result = stepSkipHold(hold, { running, now, down, other: !down, tap: false })
    hold = result.hold
    if (result.send) director.skip(game, 'bridge')
    return hold.phase
  }
  document.addEventListener('keydown', () => {
    down = true
  })
  document.addEventListener('keyup', () => {
    down = false
  })
  const advance = () => step(game, [])
  function answer() {
    const { talks, memory } = data()
    director.talker.choose(game, { tick: gameTick(game) }, talks, memory, 1)
    advance()
    return hashState(game)
  }
  const save = () => structuredClone(serialize(game))
  return {
    update,
    advance,
    answer,
    save,
    load: (saved: ReturnType<typeof save>) => restoreState(saved, game).ok,
    current: () => ({ words: data().talks.open[0]?.words, path: director.running(game)[0]?.lanes[0]?.path }),
  }
}
declare global {
  interface Window {
    crossing: Awaited<ReturnType<typeof crossing>>
  }
}
