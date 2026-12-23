import type { Bindings, Controls, Inputs } from '@automataframework/core'
import { readInputs } from '@automataframework/core/browser'

/**
 * A game with no controls file gets today's: `move` from the arrow keys (or a pad's left stick or its cross), and
 * `pointer`, where the canvas is held, both as a stick and as an action that is down while it is held.
 */
const defaultControls: Controls = {
  format: 1,
  id: 'controls',
  actions: [
    {
      id: 'move',
      label: 'Move',
      kind: 'stick',
      keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
      pad: ['stick:left', 'dpad'],
    },
  ],
  players: [],
}

/**
 * Reads a no-shell game's input through core's one reader (Command: keys, pads and touch become actions), with the
 * pointer added on top, as `run` always gave it.
 */
export function readControls(
  stage: { canvas: HTMLCanvasElement; pointAt(x: number, y: number): readonly [number, number] },
  controls: Controls | undefined,
  bindingsOf: (controls: Controls) => Bindings[],
) {
  const chosen = controls ?? defaultControls
  const reader = readInputs(chosen, bindingsOf(chosen))
  let pointer: [number, number] | null = null
  let finger = -1
  const at = (e: PointerEvent): [number, number] => [...stage.pointAt(e.clientX, e.clientY)]
  stage.canvas.addEventListener('pointerdown', (e) => ((finger = e.pointerId), (pointer = at(e))))
  stage.canvas.addEventListener('pointermove', (e) => pointer && e.pointerId === finger && (pointer = at(e)))
  // Only the finger holding the picture lets it go; one the browser takes for a gesture ends in a cancel, never an up,
  // and a page left behind ends in a blur (4-h1).
  const lift = (e: PointerEvent): void => void (e.pointerId === finger && (pointer = null))
  window.addEventListener('pointerup', lift)
  window.addEventListener('pointercancel', lift)
  window.addEventListener('blur', () => (pointer = null))
  return {
    read(): Inputs {
      return reader.read().map((one, player) => {
        // Every stick the game names is there, still or not, as it always was.
        const sticks: Record<string, [number, number]> = { ...one.sticks }
        for (const action of chosen.actions) if (action.kind === 'stick') sticks[action.id] ??= [0, 0]
        if (player !== 0) return { down: one.down, sticks }
        return {
          down: pointer ? [...one.down, 'pointer'] : one.down,
          sticks: { ...sticks, pointer: pointer ?? [0, 0] },
        }
      })
    },
    touch: reader.touch,
  }
}
