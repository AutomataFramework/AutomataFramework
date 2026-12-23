import { createSimulationHost, createRollbackSession, loadGame } from '@automataframework/core'
import { game } from './game.ts'

const idle = () => ({ down: [], sticks: {} })
export async function onlineFrame() {
  const context = createSimulationHost()
  try {
    const loaded = await loadGame(async (path) => (await fetch(path)).text(), context)
    if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
    const session = createRollbackSession(game, { players: 2, seed: 1 }, { place: 0, context })
    const samples: number[] = []
    for (let trial = 0; trial < 24; trial++) {
      while (!session.waiting) session.advance(idle)
      const from = session.confirmed
      const depth = session.state.tick - from
      if (depth !== 12) throw new Error('Wrong rollback depth ' + depth)
      const input = { down: [], sticks: { move: [trial % 2 === 0 ? 1 : -1, 0] as [number, number] } }
      session.receive({ type: 'inputs', place: 1, from, list: Array.from({ length: 12 }, () => input), at: from + 11 })
      const began = performance.now()
      session.advance(idle)
      const elapsed = performance.now() - began
      if (session.rollbacks !== trial + 1 || session.confirmed !== from + 12) throw new Error('No correction')
      if (trial >= 4) samples.push(elapsed)
    }
    return samples
  } finally {
    context.destroy()
  }
}
