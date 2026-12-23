import type { ShellExtension } from '@automataframework/shell/kit'
import Goal from './Goal.svelte'
export const goalsUi: ShellExtension = {
  name: 'goals',
  hudItems: { goal: { component: Goal, show: { on: ['goal.changed', 'resume', 'hud.peek'], for: 4 } } },
}
