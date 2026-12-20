import type { ShellExtension } from '@automataframework/shell/kit'
import TipPrompt from '../../features/ui-tip-prompt/TipPrompt.svelte'
export const tipsUi: ShellExtension = {
  name: 'tips',
  overlays: [{ id: 'tip', persistent: true, component: TipPrompt, show: { on: ['tip'], for: 8 } }],
}
