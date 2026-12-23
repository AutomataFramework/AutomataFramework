import type { ShellExtension } from '@automataframework/shell/kit'
import Shop from '../../ui-shop/Shop.svelte'
import Crafting from '../../ui-shop/Crafting.svelte'
export const tradeUi: ShellExtension = { name: 'trade', screens: { shop: Shop, crafting: Crafting } }
