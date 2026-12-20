import type { Extension } from '@automataframework/core'
import { shopSchema, recipesSchema } from '../features/trade/schema.ts'
import { actions } from '../features/trade/actions.ts'
import { check } from '../features/trade-check/check.ts'
export * from '../features/trade/schema.ts'
export * from '../features/trade/trade.ts'
export const trade: Extension = {
  check,
  name: 'trade',
  prefixes: ['shop.', 'recipes.'],
  needs: ['items'],
  facts: ['shop.'],
  kinds: { shop: shopSchema, recipes: recipesSchema },
  actions,
}
