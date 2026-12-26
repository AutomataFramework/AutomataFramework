import { type Simulation, wasPressed } from '@automataframework/core'
import type { Render } from '@automataframework/3d'
import type { ModernControls } from '@automataframework/3d/modern'
import type { VintageControls } from '@automataframework/3d/vintage'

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
    vintage: undefined as VintageControls | undefined,
    modern: undefined as ModernControls | undefined,
  }
}
