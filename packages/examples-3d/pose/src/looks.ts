import { type Simulation, wasPressed } from '@automataframework/core'
import type { Render } from '@automataframework/3d'
import type { LookControls } from '@automataframework/3d/look'

export function lookControls() {
  let stage: Render
  const active = () => stage.looks!.current()
  function connect(view: Render) {
    stage = view
    stage.hudValues = () => ({ look: active() })
  }
  function toggle(simulation: Simulation) {
    const switched = wasPressed(simulation, 'switch-look')
    if (switched) stage.setLook(active() === 'modern' ? 'vintage' : 'modern')
    return switched ? active() : undefined
  }
  return {
    connect,
    active,
    toggle,
    vintage: undefined as LookControls | undefined,
    modern: undefined as LookControls | undefined,
  }
}
