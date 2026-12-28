import { addFigureDeformer } from '@automataframework/3d'
import { bend } from './bend.ts'
import {
  addEffectorEffect2D,
  createFeel,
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
  type Loader,
  type SharedKey,
} from '@automataframework/core'

const pointsField = { type: 'integer', minimum: 1, 'x-automata': { label: 'Points', unit: 'count' } }
export const scoreGoal = kind({
  name: 'scoreGoal',
  format: 1,
  path: 'goals/{id}.json',
  schema: schemaFromJson({
    type: 'object',
    required: ['points'],
    properties: { points: pointsField },
    additionalProperties: true,
  }),
})

export const score: SharedKey<{ points: number; last: number }> = shared('score', { points: 0, last: 0 })
export const scored: EventKey<{ points: number }> = event('scored')
export const scoreFeel = createFeel({
  format: 1,
  id: 'feel',
  kind: 'feel',
  entries: [{ id: 'point', event: scored.name, flash: { strength: 0.25 } }],
})
const loader: Loader<number> = {
  kind: 'scoreLimit',
  extensions: ['score'],
  async read(bytes) {
    return Number(new TextDecoder().decode(bytes))
  },
}
export const runScore = sharedMap('score:run', { points: 0, player: { x: 2, y: 4 } })
export const showStars = presentationFlag({ id: 'score:stars', label: 'stars', default: true })
export const bonus = action({
  name: 'score.bonus',
  label: 'Add bonus points',
  params: schemaFromJson<{ points?: number }>({
    type: 'object',
    properties: { points: pointsField },
    additionalProperties: false,
  }),
  run(simulation, { points = 1 }) {
    const store = simulation.shared(runScore)
    store.setKey('points', store.get().points + points)
    return 'done'
  },
})
const survival: Module = {
  name: 'score',
  offers: {
    shaders: ['score.stars'],
    deformers: [bend.id],
    nodes: ['score.sky'],
    components2D: { scoreMarker: schemaFromJson({ type: 'object', properties: {} }) },
  },
  async load({ assets }) {
    assets.add(loader)
  },
  presentationFlags: [showStars],
  build(engine) {
    addFigureDeformer(engine, bend)
    addEffectorEffect2D(engine, {
      name: 'score.lift',
      force: (_, volume) => ({ x: 0, y: -volume.strength }),
    })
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
