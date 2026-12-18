import type { Bindings, Controls, Seat, Inputs } from '@automataframework/core'
import { readInputs } from '@automataframework/core/browser'
import { watchPointer } from '../pointer/pointer.ts'

export function playInput(
  stage: { canvas: HTMLCanvasElement; pointAt(x: number, y: number): [number, number] },
  controls: Controls | undefined,
  bindings: Bindings[],
  seats?: readonly Seat[],
) {
  const reader = controls ? readInputs(controls, bindings, { surface: stage.canvas }, seats) : undefined
  const pointer = watchPointer(stage.canvas, stage.pointAt)
  function real(): Inputs {
    const inputs = reader?.read() ?? [{ down: [], sticks: {} }]
    const index = seats ? seats.findIndex((one) => one?.mouse) : 0
    const target = inputs[index],
      at = pointer.at()
    if (target && at) [target.down, target.sticks] = [[...target.down, 'pointer'], { ...target.sticks, pointer: at }]
    return inputs
  }
  return { reader, pointer, real }
}
