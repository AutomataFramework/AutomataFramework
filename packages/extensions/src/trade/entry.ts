import type { Extension } from '@automataframework/core'
import { shopSchema, recipesSchema } from './schema.ts'
import { actions } from './actions.ts'
import { check } from './check.ts'
export * from './schema.ts'
export * from './trade.ts'
export const trade: Extension = {
  check,
  name: 'trade',
  prefixes: ['shop.', 'recipes.'],
  needs: ['items'],
  facts: ['shop.'],
  kinds: { shop: shopSchema, recipes: recipesSchema },
  actions,
}
