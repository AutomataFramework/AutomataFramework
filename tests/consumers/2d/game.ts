import { defineGame } from '@automataframework/core'
import { drawCircle2D, module2D } from '@automataframework/2d'

export const game = defineGame({
  modules: [module2D()],
  systems: {
    onPrepare: [(_simulation, renderer) => drawCircle2D(renderer, 80, 45, 12, '#ffd23f')],
  },
})
