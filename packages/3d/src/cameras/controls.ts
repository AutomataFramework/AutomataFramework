import type { Action, Controls } from '@automataframework/core'

/** Lists the standard movement and camera actions. */
export const controls: readonly Action[] = Object.freeze<Action[]>([
  { id: 'move', label: 'Move', kind: 'stick', keys: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], pad: ['stick:left'] },
  {
    id: 'look',
    label: 'Look',
    kind: 'stick',
    keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
    pad: ['stick:right'],
    touch: false,
  },
  { id: 'look-drag', label: 'Drag', kind: 'stick', keys: [], pad: [], touch: false },
  { id: 'look-mouse', label: 'Mouse', kind: 'stick', keys: [], pad: [], mouse: ['move', 'scroll'], touch: false },
  { id: 'recenter', label: 'Recenter', kind: 'button', keys: ['KeyC'], pad: ['button:11'], touch: false },
])
/**
 * Describes camera controls absent from an action list.
 * @param configured - Game controls to check.
 */
export function missingControls(configured: { actions: readonly Controls['actions'][number][] }): string {
  const missing = controls.filter(
    ({ id, kind }) => !configured.actions.some((action) => action.id === id && action.kind === kind),
  )
  return missing.length ? `Add the missing controls: ${missing.map((action) => action.id).join(', ')}.` : ''
}
