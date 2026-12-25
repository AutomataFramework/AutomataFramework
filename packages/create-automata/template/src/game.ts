import type { Renderer, SimulationView } from '@automataframework/core'
import { clear2D, drawRect2D, module2D, view2D } from '@automataframework/2d'
import { Events, defineGame, observe } from '@automataframework/core'
import { movePlayer, reachCoin } from './rules.ts'
import { placeThings, placeThingsAgain, yard } from './things.ts'

// Walk the white square onto the yellow one, three times. Use the arrow keys or a stick.

/** The floor covers all that this screen shows, so a phone of any shape shows more floor and never an empty strip. */
function drawFloor(_simulation: SimulationView, renderer: Renderer) {
  const { left, top, right, bottom } = view2D(renderer)
  clear2D(renderer)
  drawRect2D(renderer, left, top, right - left, bottom - top, '#101820')
}

function drawThings(simulation: SimulationView, renderer: Renderer) {
  const { player, coin } = simulation.shared(yard).get()
  drawRect2D(renderer, coin, 16, 16, '#ffd23f')
  drawRect2D(renderer, player, 16, 16, '#ffffff')
}

export const game = defineGame({
  modules: [module2D()],
  shared: [yard],
  systems: {
    onStart: [placeThings],
    onTick: [movePlayer, reachCoin],
    onPrepare: [drawFloor, drawThings],
  },
  observers: [observe(Events.contentReloaded, placeThingsAgain)],
})
