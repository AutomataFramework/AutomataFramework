import { drawRect2D, module2D } from '@automataframework/2d'
import { defineGame, stick } from '@automataframework/core'
export const game = defineGame({
  modules: [module2D()],
  start: () => ({ x: 20, y: 20 }),
  update(_, simulation) {
    const [dx, dy] = stick(simulation, 'move')
    simulation.game.x += dx * 2
    simulation.game.y += dy * 2
  },
  systems: { onPrepare: [(view, renderer) => drawRect2D(renderer, view.game, 16, 16, '#ffd23f')] },
})
