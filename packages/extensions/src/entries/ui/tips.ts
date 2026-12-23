import type { ShellExtension } from '@automataframework/shell/kit'
import TipPrompt from '../../ui-tips/TipPrompt.svelte'
export const tipsUi: ShellExtension = {
  name: 'tips',
  overlays: [{ id: 'tip', persistent: true, component: TipPrompt, show: { on: ['tip'], for: 8 } }],
}
