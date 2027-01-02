import type { Module, Renderer, Simulation, SimulationView } from '@automataframework/core'
import { effect, takeEffects, wasPressed } from '@automataframework/core'
import { render } from '@automataframework/3d'

const switchLook = effect<true>('switch look')

/** The rules only ask. A game that plays without a screen has no look to change. */
function askForLook(simulation: Simulation) {
  if (wasPressed(simulation, 'switch-look')) simulation.emit(switchLook, true)
}

export function nextLook(names: readonly string[], current: string) {
  const nonPlain = names.filter((name) => name !== 'plain')
  const styles = nonPlain.filter((name) => name !== 'automata')
  if (!styles.length) return nonPlain[0] ?? names[0]
  return styles[(styles.indexOf(current) + 1) % styles.length]
}

function changeLook(simulation: SimulationView, renderer: Renderer) {
  const { looks } = renderer.shared(render)
  const presses = takeEffects(simulation, switchLook).length
  if (!looks) return
  for (let press = 0; press < presses; press++) {
    const next = nextLook(looks.names(), looks.current())
    if (next !== undefined) looks.choose(next)
  }
}

/** The Style button. The look belongs to the screen, so it is never part of a save. */
export const styleButton: Module = {
  name: 'style button',
  build(engine) {
    engine.shared(switchLook).systems({ onTick: [askForLook], onPrepare: [changeLook] })
  },
  async openRenderer(renderer) {
    const stage = renderer.shared(render)
    stage.hudValues = () => ({ look: stage.looks!.current() })
  },
}
