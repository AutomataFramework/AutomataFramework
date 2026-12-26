import type { Stage, Bindings, Controls, Seat, Inputs } from '@automataframework/core'
import { readInputs } from '@automataframework/core/browser'
import { watchPointer } from './pointer.ts'

export function playInput(
  stage: Pick<Stage, 'canvas' | 'pointAt'>,
  controls: Controls | undefined,
  bindings: Bindings[],
  seats?: readonly Seat[],
  pause?: { playing(): boolean; send(): void },
) {
  const surface = stage.canvas
  const lockLost = () => pause?.playing() && pause.send()
  const reader = controls && readInputs(controls, bindings, { surface, lockLost }, seats)
  const names = controls?.touchLook
  const look = names && reader && { ...names, nudge: reader.nudge, touch: reader.touch }
  const pointer = watchPointer(surface, (x, y) => stage.pointAt(x, y), look)
  function real(): Inputs {
    const inputs = reader?.read() ?? [{ down: [], sticks: {} }]
    const index = seats ? seats.findIndex((one) => one?.mouse) : 0
    const target = inputs[index]
    const at = pointer.at()
    if (target && at) [target.down, target.sticks] = [[...target.down, 'pointer'], { ...target.sticks, pointer: at }]
    return inputs
  }
  return { reader, pointer, real }
}
