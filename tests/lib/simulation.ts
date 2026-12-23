import { type Context, context, newState, provide, simulationOf } from '@automataframework/core'

/** The shell's game adapter, with an empty game for tests that exercise a queue in isolation. */
export function testSimulation(own: Context = context()) {
  const active = simulationOf(own)
  if (active) return active
  provide(own, () => newState({ init: () => ({}), update: (state) => state }, { players: 1, seed: 1 }))
  return simulationOf(own)!
}
