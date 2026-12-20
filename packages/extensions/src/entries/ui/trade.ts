import type { ShellExtension } from '@automataframework/shell/kit'
import Shop from '../../features/ui-shop/Shop.svelte'
import Crafting from '../../features/ui-crafting/Crafting.svelte'
export const tradeUi: ShellExtension = { name: 'trade', screens: { shop: Shop, crafting: Crafting } }
