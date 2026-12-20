import type { Extension } from '@automataframework/core'
import { shopSchema, recipesSchema } from '../trade/schema.ts'
import { actions } from '../trade/actions.ts'
import { check } from './check.ts'
export * from '../trade/schema.ts'
export * from '../trade/trade.ts'
export const trade: Extension = {
  check,
  name: 'trade',
  prefixes: ['shop.', 'recipes.'],
  needs: ['items'],
  facts: ['shop.'],
  kinds: { shop: shopSchema, recipes: recipesSchema },
  actions,
}
