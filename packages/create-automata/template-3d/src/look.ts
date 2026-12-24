import type { Module, Renderer, Simulation, SimulationView } from '@automataframework/core'
import { effect, takeEffects, wasPressed } from '@automataframework/core'
import { render3D } from '@automataframework/3d'

const switchLook = effect<true>('switch look')

/** The rules only ask. A game that plays without a screen has no look to change. */
function askForLook(simulation: Simulation) {
  if (wasPressed(simulation, 'switch-look')) simulation.emit(switchLook, true)
}

function changeLook(simulation: SimulationView, renderer: Renderer) {
  const stage = renderer.shared(render3D)
  for (let presses = takeEffects(simulation, switchLook).length; presses > 0; presses--)
    stage.looks?.choose(stage.looks.current() === 'modern' ? 'vintage' : 'modern')
}

/** The Style button. The look belongs to the screen, so it is never part of a save. */
export const styleButton: Module = {
  name: 'style button',
  build(engine) {
    engine.shared(switchLook).systems({ onTick: [askForLook], onPrepare: [changeLook] })
  },
  async openRenderer(renderer) {
    const stage = renderer.shared(render3D)
    stage.hudValues = () => ({ look: stage.looks!.current() })
  },
}
