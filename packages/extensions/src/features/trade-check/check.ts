import type { Extension } from '@automataframework/core'
import { values, placed, parameter } from '../../lib/check.ts'
import { type ShopFile, type RecipesFile, tradeProblems } from '../trade/schema.ts'
import type { ItemsFile } from '../items/items.ts'
export const check: NonNullable<Extension['check']> = {
  files(files) {
    return files.flatMap((file) => {
      if (file.kind !== 'shop' && file.kind !== 'recipes') return []
      const data = file.value as ShopFile | RecipesFile
      return placed(
        file,
        tradeProblems(
          data,
          values<ItemsFile>(files, 'items').find((pack) => pack.id === data.items),
        ),
      )
    })
  },
  *words(file) {
    if (file.kind !== 'shop' && file.kind !== 'recipes') return
    const data = file.value as ShopFile | RecipesFile
    yield data.name
  },
  action(name, params, files) {
    const missing = (key: string, kind: string, fix: string) =>
      parameter(key, `No ${kind} named "${params[key]}" is listed.`, fix)
    if (name.startsWith('shop.')) {
      const key = name === 'shop.open' ? 'id' : 'shop'
      const shop = files.find((file) => file.kind === 'shop' && (file.value as ShopFile).id === params[key])?.value as
        ShopFile | undefined
      if (!shop) return missing(key, 'shop', 'Use the id of a listed shop.')
      else if ('item' in params) {
        const list = name === 'shop.buy' ? 'sells' : 'buys'
        if (!shop[list].some((row) => row.item === params['item']))
          return missing('item', 'item', `Use an item in "${shop.id}" under "${list}".`)
      }
    }
    if (name.startsWith('recipes.')) {
      const key = name === 'recipes.open' ? 'id' : 'recipes'
      const book = files.find((file) => file.kind === 'recipes' && (file.value as RecipesFile).id === params[key])
        ?.value as RecipesFile | undefined
      if (!book) return missing(key, 'recipes file', 'Use the id of a listed recipes file.')
      else if ('recipe' in params && !book.recipes.some((row) => row.id === params['recipe']))
        return missing('recipe', 'recipe', `Use a recipe in "${book.id}".`)
    }

    return []
  },
}
