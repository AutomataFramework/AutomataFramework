import type { ShellExtension } from '@automataframework/shell/kit'
import Inventory from '../../ui-items/Inventory.svelte'
import Equipment from '../../ui-gear/Equipment.svelte'
import Wheel from '../../ui-wheel/Wheel.svelte'
/** Adds inventory, equipment and quick selection to the shell. */
export const itemsUi: ShellExtension = {
  name: 'items',
  tabs: { inventory: Inventory, equipment: Equipment },
  overlays: [{ id: 'wheel', component: Wheel, show: { on: ['change', 'use', 'wheel', 'hud.peek'], for: 3 } }],
}
