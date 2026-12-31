import type { PersonaName, Policy } from '../timeline.ts'
import type { ActionSet } from './actions.ts'

export function scripted(
  name: Extract<PersonaName, 'passive' | `hold:${string}` | `mash:${string}`>,
  actions: ActionSet,
): Policy {
  if (name === 'passive') return () => []
  const action = name.slice(5)
  const stick = actions.sticks.includes(action)
  if (!stick && !actions.buttons.includes(action)) throw Error('Unknown action ' + action)
  return ({ tick }) => {
    if (name.startsWith('mash:') && tick % 6 !== 0) return []
    return [stick ? { down: [], sticks: { [action]: [1, 0] } } : { down: [action], sticks: {} }]
  }
}
