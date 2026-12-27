import {
  createEngine,
  createRuleManager,
  createSimulation,
  hashState,
  step,
  type Simulation,
} from '@automataframework/core'
import { module2D, type Scene2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'
import { createSequenceRunner } from '../../../extensions/src/entries/sequences.ts'

export const room: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'room',
  objects: [
    {
      id: 'fixture',
      position2D: { x: 8, y: 8 },
      components: {
        light2D: {
          type: 'point',
          radius: 24,
          falloff: 'none',
          colour: '#808080',
          id: 'lamp',
          flicker: { amount: 0.5, speed: 5, seed: 0.2 },
        },
      },
    },
  ],
}
export function recording() {
  return createSequenceRunner(createRuleManager(), [
    {
      format: 3,
      kind: 'sequence',
      id: 'dim',
      steps: [
        {
          type: 'call',
          id: 'light',
          name: 'light2D',
          params: { light: 'lamp', flicker: 6, strength: 0.5, colour: '#ff0000' },
        },
      ],
    },
  ])
}
export function advance(game: Simulation) {
  step(game, [{ down: [], sticks: {} }])
  return hashState(game)
}
export async function hashes() {
  const director = recording()
  const manifest = {
    format: 1,
    id: 'cellar',
    name: 'Cellar',
    languages: ['en'],
    start: 'play',
    size: [16, 16],
    assets: [],
    content: [{ kind: 'scene2D', id: room.id, path: 'scene.json' }],
  }
  const { plan, content } = await createEngine()
    .add(module2D({ scene: room.id, shading: 'lit', pixelArt: true }), lightModule2D(), director)
    .build({
      read: async (path) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : room)),
    })
  using game = createSimulation(plan, content, { players: 1, seed: 8 })
  step(game, [])
  director.start(game, 'dim')
  return Array.from({ length: 8 }, () => advance(game))
}
