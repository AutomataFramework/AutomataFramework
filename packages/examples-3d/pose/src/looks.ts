import { type Simulation, hostOf, wasPressed, motionLevel } from '@automataframework/core'
import type { Render3D } from '@automataframework/3d'
import type { ModernControls3D } from '@automataframework/3d/modern'
import type { VintageControls3D } from '@automataframework/3d/vintage'

export function lookControls() {
  let stage: Render3D
  const active = () => stage.looks!.current()
  function connect(view: Render3D) {
    stage = view
    stage.hudValues = () => ({ look: active() })
  }
  function toggle(simulation: Simulation) {
    const switched = wasPressed(simulation, 'switch-look')
    if (switched) stage.setLook(active() === 'modern' ? 'vintage' : 'modern')
    const lessMotion = !!motionLevel(hostOf(simulation.state))
    if (['modern', 'vintage'].includes(active()) && stage.look().lessMotion !== lessMotion)
      stage.setLook({ lessMotion })
    return switched ? active() : undefined
  }
  return {
    connect,
    active,
    toggle,
    vintage: undefined as VintageControls3D | undefined,
    modern: undefined as ModernControls3D | undefined,
  }
}
