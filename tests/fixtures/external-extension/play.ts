import { createEngine, createSimulation, hashState, step } from '@automataframework/core'
import { score, survival } from 'external-extension'

const { plan, content } = await createEngine().add(survival).build()
function play() {
  using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
  step(simulation, [])
  step(simulation, [])
  return { points: simulation.shared(score).points, hash: hashState(simulation) }
}
console.log(JSON.stringify([play(), play()]))
plan.destroy()
