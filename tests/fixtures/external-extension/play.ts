import { createEngine, createSimulation, createTimeTravel, hashState, step } from '@automataframework/core'
import { score, survival } from 'external-extension'

const { plan, content } = await createEngine().add(survival).build()
function play() {
  using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
  step(simulation, [])
  step(simulation, [])
  return { ...simulation.shared(score), hash: hashState(simulation) }
}
const first = play()
function inspect() {
  using travel = createTimeTravel(plan, content, {
    format: 1,
    id: 'two-steps',
    game: plan.id,
    build: '',
    seed: 17,
    players: 1,
    runs: [[2, []]],
    end: { tick: 2, hash: first.hash },
  })
  travel.seek(travel.last)
  return travel.snapshot().hash
}
console.log(JSON.stringify([first, play(), inspect()]))
plan.destroy()
