import { type SimulationHost, createSimulationHost, newState, simulationOf } from '@automataframework/core'

/** The shell's game adapter, with an empty game for tests that exercise a queue in isolation. */
export function testSimulation(own: SimulationHost = createSimulationHost()) {
  const active = simulationOf(own)
  if (active) return active
  newState({ init: () => ({}), update: (state) => state }, { players: 1, seed: 1 }, own)
  return simulationOf(own)!
}
