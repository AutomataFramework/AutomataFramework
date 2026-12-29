import { expect, mock, test } from 'bun:test'
import { createEngine, createSimulation } from '@automataframework/core'
import { addCameraTargetSource, resolveTarget } from '../../../src/camera-rig/targets/index.ts'

test('camera sources leave 20 simultaneous simulations free of entity worlds until needed', async () => {
  const { plan, content } = await createEngine().build()
  const simulations = Array.from({ length: 20 }, () => createSimulation(plan, content, { players: 1, seed: 3 }))
  try {
    const source = mock(() => undefined)
    const removals = simulations.map((simulation) => addCameraTargetSource(simulation, source))
    const first = simulations[0]!
    const subject = first.spawn()
    resolveTarget(first, subject)
    expect(source).toHaveBeenCalledTimes(1)
    for (const remove of removals) remove()
    resolveTarget(first, subject)
    expect(source).toHaveBeenCalledTimes(1)
  } finally {
    for (const simulation of simulations) simulation.destroy()
  }
})
