import type { Placed, Rect } from '../touch-layout/places.ts'
import type { Host } from './host.ts'

type ButtonHandler = (boxes: Map<Placed, Rect>) => void

const buttonHandlers = new WeakMap<Host['actionRow'], ButtonHandler>()
const noop: ButtonHandler = () => {}

export function registerPlacedButtons(actionRow: Host['actionRow'], handler: ButtonHandler): void {
  buttonHandlers.set(actionRow, handler)
}

export function placedButtonsFor(actionRow: Host['actionRow']): ButtonHandler {
  return buttonHandlers.get(actionRow) ?? noop
}
