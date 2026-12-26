import {
  kind,
  schemaFromJson,
  event,
  observe,
  monitor,
  action,
  sharedMap,
  presentationFlag,
  shared,
  type EventKey,
  type Module,
  type SharedKey,
} from '@automataframework/core'

export const scoreGoal = kind({
  name: 'scoreGoal',
  format: 1,
  path: 'goals/{id}.json',
  schema: schemaFromJson({
    type: 'object',
    required: ['points'],
    properties: { points: { type: 'integer', minimum: 1 } },
    additionalProperties: true,
  }),
})

export const score: SharedKey<{ points: number; last: number }> = shared('score', { points: 0, last: 0 })
export const scored: EventKey<{ points: number }> = event('scored')
export const runScore = sharedMap('score:run', { points: 0, player: { x: 2, y: 4 } })
export const showStars = presentationFlag({ id: 'score:stars', label: 'stars', default: true })
export const bonus = action({
  name: 'score.bonus',
  label: 'Add a point',
  params: schemaFromJson({ type: 'object', properties: {} }),
  run(simulation) {
    const store = simulation.shared(runScore)
    store.setKey('points', store.get().points + 1)
    return 'done'
  },
})
const survival: Module = {
  name: 'score',
  presentationFlags: [showStars],
  build(engine) {
    engine
      .kinds(scoreGoal)
      .shared(score, runScore)
      .actions(bonus)
      .observers(
        observe(scored, (simulation, payload) => {
          simulation.shared(score).last = payload.points
        }),
      )
      .systems({
        onTick: [
          (simulation) => {
            const store = simulation.shared(runScore)
            store.setKey('points', store.get().points + (simulation.input.isDown('go', 1) ? 2 : 1))
            const points = ++simulation.shared(score).points
            simulation.trigger(scored, { points })
            monitor(simulation, 'score:points', points)
          },
        ],
      })
  },
}

export default survival
