import { z } from 'zod'
import { type FileIssue, fileIssues } from '../lib/file-issues.ts'
import { type ItemsFile, itemOf } from '../items/items.ts'
import {
  changeEach,
  changeFields,
  conditionList,
  envelope,
  field,
  kind,
  nameConditions,
  recordId,
  uniqueIds,
  withIds,
} from '@automataframework/core'

const name = z.string().min(1)
const positive = z.int().min(1)
const common = {
  name: field(name, { label: 'Name', control: 'words' }),
  items: field(name, { label: 'Items file', reference: 'items' }),
  when: field(conditionList.optional(), { label: 'When', control: 'conditions' }),
}
const itemName = field(name, { label: 'Item' })
const price = z.strictObject({
  id: recordId,
  item: itemName,
  price: field(positive, { label: 'Price', unit: 'count' }),
})
const amount = z.strictObject({ item: itemName, count: field(positive, { label: 'Count', unit: 'count' }) })

function unique(check: z.RefinementCtx, path: (string | number)[], ids: string[], key: string) {
  const seen = new Set<string>()
  for (const [index, id] of ids.entries()) {
    if (seen.has(id))
      check.addIssue({
        code: 'custom',
        path: [...path, index, key],
        message: `repeats "${id}"`,
        params: { fix: 'List it only once.' },
      })
    seen.add(id)
  }
}

/** Validates a shop's trading rules. */
export const shopSchema = z
  .strictObject({
    ...envelope('shop', 2, name),
    ...common,
    money: field(name, { label: 'Item to pay with' }),
    sells: z
      .array(price.extend({ stock: field(positive.optional(), { label: 'Stock', unit: 'count' }) }))
      .superRefine(uniqueIds),
    buys: z.array(price).superRefine(uniqueIds),
  })
  .superRefine((shop, check) => {
    for (const list of ['sells', 'buys'] as const)
      unique(
        check,
        [list],
        shop[list].map((row) => row.item),
        'item',
      )
  })

/** Validates crafting recipes. */
export const recipesSchema = z
  .strictObject({
    ...envelope('recipes', 2, name),
    ...common,
    recipes: z.array(
      z.strictObject({
        id: field(name, { label: 'Id' }),
        makes: amount,
        from: z
          .array(amount.extend({ id: recordId }))
          .min(1)
          .superRefine(uniqueIds),
      }),
    ),
  })
  .superRefine(({ recipes }, check) => {
    unique(
      check,
      ['recipes'],
      recipes.map((row) => row.id),
      'id',
    )
    for (const [index, row] of recipes.entries())
      unique(
        check,
        ['recipes', index, 'from'],
        row.from.map((one) => one.item),
        'item',
      )
  })

/** Registers shop content. */
export const shopKind = kind({
  name: 'shop',
  format: 2,
  path: 'content/{id}.json',
  schema: shopSchema,
  upgrades: { 1: changeFields({ when: nameConditions, sells: withIds('sale'), buys: withIds('purchase') }) },
})
const nameParts = changeFields({ from: withIds('part') })
/** Registers crafting recipe collections. */
export const recipesKind = kind({
  name: 'recipes',
  format: 2,
  path: 'content/{id}.json',
  schema: recipesSchema,
  upgrades: { 1: changeFields({ when: nameConditions, recipes: changeEach(nameParts) }) },
})

/** A shop as code may write it, with or without the ids of its rows. */
export type ShopFile = z.input<typeof shopSchema>
/** Lists crafting recipes and their ingredients. */
export type RecipesFile = z.input<typeof recipesSchema>

/**
 * Checks shops or recipes for invalid item references.
 * @param file - Shop or recipe collection.
 * @param items - Item definitions.
 */
export function tradeProblems(file: ShopFile | RecipesFile, items?: ItemsFile): FileIssue[] {
  const problems = fileIssues(file.kind === 'shop' ? shopKind : recipesKind, file)
  if (problems.length) return problems
  if (!items || items.id !== file.items)
    return [
      {
        path: ['items'],
        message: `names an unknown items file "${file.items}"`,
        fix: 'Use the id of a listed items file.',
      },
    ]
  const check = (path: (string | number)[], id: string) => {
    if (!itemOf(items, id))
      problems.push({ path, message: `names an unknown item "${id}"`, fix: `Use an item from "${file.items}".` })
  }
  if (file.kind === 'shop') {
    check(['money'], file.money)
    for (const list of ['sells', 'buys'] as const)
      file[list].forEach((row, index) => check([list, index, 'item'], row.item))
  } else {
    file.recipes.forEach(({ makes, from }, index) => {
      check(['recipes', index, 'makes', 'item'], makes.item)
      from.forEach(({ item }, at) => check(['recipes', index, 'from', at, 'item'], item))
    })
  }
  return problems
}
