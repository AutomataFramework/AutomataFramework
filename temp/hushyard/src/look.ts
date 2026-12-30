import type { Module, Renderer, Simulation, SimulationView } from '@automataframework/core'
import { effect, takeEffects, wasPressed } from '@automataframework/core'
import { render } from '@automataframework/3d'

const switchLook = effect<true>('switch look')
/** Each look reads its own numbers from a sky. The stock Modern night is as bright as a grey day, so this yard has a darker one. */
const nights = { vintage: 'vintage-night', modern: 'moonlit' } as const

/** The rules only ask. A game that plays without a screen has no look to change. */
function askForLook(simulation: Simulation) {
  if (wasPressed(simulation, 'switch-look')) simulation.emit(switchLook, true)
}

const styleOf = (renderer: Renderer) => (renderer.shared(render).looks?.current() === 'modern' ? 'modern' : 'vintage')

function changeLook(simulation: SimulationView, renderer: Renderer) {
  const stage = renderer.shared(render)
  for (let presses = takeEffects(simulation, switchLook).length; presses > 0; presses--)
    stage.looks?.choose(styleOf(renderer) === 'modern' ? 'vintage' : 'modern')
  const atmosphere = nights[styleOf(renderer)]
  if (stage.look3D().atmosphere !== atmosphere) stage.setLook3D({ atmosphere })
}

/** The Style button. The look belongs to the screen, so it is never part of a save. */
export const styleButton: Module = {
  name: 'style button',
  build(engine) {
    engine.shared(switchLook).systems({ onTick: [askForLook], onPrepare: [changeLook] })
  },
}
