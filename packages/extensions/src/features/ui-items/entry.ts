import { type ShellExtension } from '@automataframework/shell/kit'
import Inventory from '../ui-inventory/Inventory.svelte'
import Equipment from '../ui-equipment/Equipment.svelte'
import Wheel from '../ui-item-wheel/Wheel.svelte'
export const itemsUi: ShellExtension = {
  name: 'items',
  tabs: { inventory: Inventory, equipment: Equipment },
  overlays: [{ id: 'wheel', component: Wheel, show: { on: ['change', 'use', 'wheel', 'hud.peek'], for: 3 } }],
}
