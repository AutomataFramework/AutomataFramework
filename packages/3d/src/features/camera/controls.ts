import type { Action, Controls } from '@automataframework/core'

/**
 * The controls every 3D game starts from: walk, turn the camera, zoom, and skip a cutscene. A game's controls file
 * lists them (it may add more), and they remap like any action. Skip is never Escape or Start, which pause.
 */
export const controls3d: Action[] = [
  { id: 'move', label: 'Move', kind: 'stick', keys: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], pad: ['stick:left'] },
  {
    id: 'camera',
    label: 'Turn the camera',
    kind: 'stick',
    keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
    pad: ['stick:right'],
  },
  { id: 'zoom', label: 'Zoom', kind: 'stick', keys: ['BracketLeft', 'BracketRight', 'Equal', 'Minus'], pad: ['dpad'] },
  { id: 'skip', label: 'Skip', kind: 'button', keys: ['Enter', 'Space'], pad: ['button:0'] },
]

/** A 3D game's controls when it has no controls file. */
export const defaultControls3d: Controls = { format: 1, id: 'controls', actions: controls3d, players: [] }

/** The 3D actions a controls file leaves out, as one plain sentence, or null when it has them all. */
export function missingControls(controls: Controls | undefined): string | null {
  if (!controls) return null
  const have = new Set(controls.actions.map((action) => action.id))
  const missing = controls3d.filter((action) => !have.has(action.id)).map((action) => `"${action.id}"`)
  if (missing.length === 0) return null
  return `The controls file has no ${missing.join(', ')}. A 3D game needs move, camera, zoom and skip: copy them from controls3d.`
}
