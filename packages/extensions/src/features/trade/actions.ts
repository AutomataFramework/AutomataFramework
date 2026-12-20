import { z } from 'zod'
const identifier = z.string().min(1)
const byId = z.strictObject({ id: identifier })
const count = z.int().positive().optional().describe('a whole number of 1 or more')
const purchase = z.strictObject({ shop: identifier, item: identifier, count })
export const actions = {
  'shop.open': byId,
  'shop.buy': purchase,
  'shop.sell': purchase,
  'recipes.open': byId,
  'recipes.craft': z.strictObject({ recipes: identifier, recipe: identifier }),
}
