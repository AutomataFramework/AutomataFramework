import { shared, type Module, type SharedKey } from '@automataframework/core'

export const score: SharedKey<{ points: number }> = shared('score', { points: 0 })
export const survival: Module = {
  name: 'score',
  build(engine) {
    engine.shared(score).systems({
      onTick: [(simulation) => simulation.shared(score).points++],
    })
  },
}
