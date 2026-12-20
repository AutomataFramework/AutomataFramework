import { z } from 'zod'
import { type FileIssue, fileIssues } from '../../lib/file-issues.ts'
import { type ItemsFile, itemOf } from '../items/items.ts'
import { ruleCondition as condition } from '@automataframework/core'

const name = z.string().min(1)
const positive = z.int().min(1)
const common = { format: z.literal(1), id: name, name, items: name, when: z.array(condition).optional() }
const price = z.strictObject({ item: name, price: positive })
const amount = z.strictObject({ item: name, count: positive })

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

export const shopSchema = z
  .strictObject({
    ...common,
    kind: z.literal('shop'),
    money: name,
    sells: z.array(price.extend({ stock: positive.optional() })),
    buys: z.array(price),
  })
  .superRefine((shop, check) => {
    for (const field of ['sells', 'buys'] as const)
      unique(
        check,
        [field],
        shop[field].map((row) => row.item),
        'item',
      )
  })

export const recipesSchema = z
  .strictObject({
    ...common,
    kind: z.literal('recipes'),
    recipes: z.array(z.strictObject({ id: name, makes: amount, from: z.array(amount).min(1) })),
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

export type ShopFile = z.infer<typeof shopSchema>
export type RecipesFile = z.infer<typeof recipesSchema>

export function tradeProblems(file: ShopFile | RecipesFile, items?: ItemsFile): FileIssue[] {
  const problems = fileIssues(file.kind === 'shop' ? shopSchema : recipesSchema, file)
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
    for (const field of ['sells', 'buys'] as const)
      file[field].forEach(({ item }, index) => check([field, index, 'item'], item))
  } else {
    file.recipes.forEach(({ makes, from }, index) => {
      check(['recipes', index, 'makes', 'item'], makes.item)
      from.forEach(({ item }, at) => check(['recipes', index, 'from', at, 'item'], item))
    })
  }
  return problems
}
