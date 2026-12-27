import type { Extension } from '@automataframework/core'
import { shopKind, recipesKind } from './schema.ts'
import { actions } from './actions.ts'
import { check } from './check.ts'
export * from './schema.ts'
export * from './trade.ts'
/** Adds shop transactions and crafting. */
export const trade: Extension = {
  check,
  name: 'trade',
  prefixes: ['shop.', 'recipes.'],
  needs: ['items'],
  facts: ['shop.'],
  kinds: { shop: shopKind, recipes: recipesKind },
  actions,
}
