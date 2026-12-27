import { createEngine, type Module, createSimulation, hashState, step, type Simulation } from '@automataframework/core'
import { module2D, type Scene2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'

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
export function recording(): Module & { start(): void } {
  const params = { light: 'lamp', flicker: 6, strength: 0.5, colour: '#ff0000' }
  const call = { own: {} }
  let running = false
  function dim(simulation: Simulation) {
    if (running) running = simulation.plan.actions.get('light2D')!.run(simulation, params, call) === 'running'
  }
  return {
    name: 'recording',
    build(engine) {
      engine.systems({ onTick: [dim] })
    },
    start() {
      running = true
    },
  }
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
  director.start()
  return Array.from({ length: 8 }, () => advance(game))
}
