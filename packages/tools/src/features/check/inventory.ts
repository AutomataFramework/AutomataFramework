import {
  type ItemsFile,
  type Manifest,
  type Problem,
  type RecipesFile,
  type ShopFile,
  type SkillsFile,
  itemsProblems,
  parseJson,
  skillsProblems,
  tradeProblems,
} from '@automataframework/core'
import type { Loaded } from './words.ts'

export function* inventoryWords(file: Loaded) {
  if (file.kind === 'items') {
    const pack = file.value as ItemsFile
    for (const list of [pack.kinds, pack.slots, pack.stats]) for (const row of list ?? []) yield row.label
  }
  if (file.kind === 'items' || file.kind === 'skills') {
    const rows = file.kind === 'items' ? (file.value as ItemsFile).items : (file.value as SkillsFile).nodes
    for (const row of rows) {
      yield row.name
      if (row.says) yield row.says
    }
  }
  if (file.kind === 'shop' || file.kind === 'recipes') yield (file.value as ShopFile | RecipesFile).name
}

export function inventoryProblems(files: Loaded[], manifest: Manifest): Problem[] {
  const packs = files.filter((file) => file.kind === 'items').map((file) => file.value as ItemsFile)
  const ids = new Set(packs.flatMap((pack) => pack.items.map((item) => item.id)))
  const images = new Set(manifest.assets.filter((asset) => asset.kind === 'image').map((asset) => asset.id))
  const problems: Problem[] = []
  for (const file of files) {
    if (!['items', 'skills', 'shop', 'recipes'].includes(file.kind)) continue
    const parsed = parseJson(file.text)
    if (!parsed.ok) continue
    const data = file.value as ItemsFile | SkillsFile | ShopFile | RecipesFile
    const issues =
      data.kind === 'items'
        ? itemsProblems(data, images)
        : data.kind === 'skills'
          ? skillsProblems(data, ids, images)
          : tradeProblems(
              data,
              packs.find((pack) => pack.id === data.items),
            )
    for (const { path, message, fix } of issues)
      problems.push({ file: file.path, line: parsed.lineOf(path), message: `"${path.join('.')}" ${message}.`, fix })
  }
  return problems
}

export function checkInventoryAction(
  name: string,
  params: Record<string, unknown>,
  files: Loaded[],
  report: (path: string[], message: string, fix: string) => void,
): void {
  const missing = (key: string, kind: string, fix: string) =>
    report(['params', key], `No ${kind} named "${params[key]}" is listed.`, fix)
  if (name.startsWith('items.') || name === 'equipment.equip' || name === 'equipment.unequip') {
    const packs = files.filter((file) => file.kind === 'items').map((file) => file.value as ItemsFile)
    if (name === 'equipment.unequip') {
      if (!packs.some((pack) => pack.slots?.some((slot) => slot.id === params['slot'])))
        missing('slot', 'slot', 'Use a slot from a listed items file.')
    } else if (!packs.some((pack) => pack.items.some((item) => item.id === params['id'])))
      missing('id', 'item', 'Use an item from a listed items file.')
  }
  if (
    name === 'skills.unlock' &&
    !files.some(
      (file) => file.kind === 'skills' && (file.value as SkillsFile).nodes.some((node) => node.id === params['id']),
    )
  )
    missing('id', 'skill', 'Use a node from a listed skills file.')
  if (name.startsWith('shop.')) {
    const key = name === 'shop.open' ? 'id' : 'shop'
    const shop = files.find((file) => file.kind === 'shop' && (file.value as ShopFile).id === params[key])?.value as
      ShopFile | undefined
    if (!shop) missing(key, 'shop', 'Use the id of a listed shop.')
    else if ('item' in params) {
      const list = name === 'shop.buy' ? 'sells' : 'buys'
      if (!shop[list].some((row) => row.item === params['item']))
        missing('item', 'item', `Use an item in "${shop.id}" under "${list}".`)
    }
  }
  if (name.startsWith('recipes.')) {
    const key = name === 'recipes.open' ? 'id' : 'recipes'
    const book = files.find((file) => file.kind === 'recipes' && (file.value as RecipesFile).id === params[key])
      ?.value as RecipesFile | undefined
    if (!book) missing(key, 'recipes file', 'Use the id of a listed recipes file.')
    else if ('recipe' in params && !book.recipes.some((row) => row.id === params['recipe']))
      missing('recipe', 'recipe', `Use a recipe in "${book.id}".`)
  }
}
