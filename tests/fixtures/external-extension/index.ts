import { event, observe, shared, type EventKey, type Module, type SharedKey } from '@automataframework/core'

export const score: SharedKey<{ points: number; last: number }> = shared('score', { points: 0, last: 0 })
export const scored: EventKey<{ points: number }> = event('scored')
export const survival: Module = {
  name: 'score',
  build(engine) {
    engine
      .shared(score)
      .observers(
        observe(scored, (simulation, payload) => {
          simulation.shared(score).last = payload.points
        }),
      )
      .systems({
        onTick: [
          (simulation) => {
            simulation.trigger(scored, { points: ++simulation.shared(score).points })
          },
        ],
      })
  },
}
