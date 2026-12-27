import {
  feedback,
  type RuleManager,
  createRuleManager,
  type RuleMemory,
  addQuality,
  itemCountOf,
  qualityOf,
} from '@automataframework/core'
import { requireValid } from '../lib/file-issues.ts'
import { type ItemsFile, giveItem, itemOf, itemsProblems, takeItem } from '../items/items.ts'
import { actions } from './actions.ts'
import { type ShopFile, type RecipesFile, tradeProblems } from './schema.ts'

/** Reports whether a purchase succeeded or why it failed. */
export type Bought = 'bought' | 'closed' | 'unknown' | 'no-money' | 'no-stock' | 'no-room'
/** Reports whether a sale succeeded or why it failed. */
export type Sold = 'sold' | 'closed' | 'unknown' | 'none-held'
/** Reports whether crafting succeeded or why it failed. */
export type Crafted = 'crafted' | 'closed' | 'unknown' | 'missing' | 'no-room'

const soldKey = (shop: ShopFile, item: string) => `shop.${shop.id}.sold.${item}`

/**
 * Looks up remaining stock for an item.
 * @param shop - Shop definition.
 * @param memory - Rule memory for the current run.
 * @param item - Item ID.
 */
export function stockLeft(shop: ShopFile, memory: RuleMemory, item: string): number | null {
  const row = shop.sells.find((one) => one.item === item)
  if (!row) return 0
  if (row.stock === undefined) return null
  return Math.max(0, row.stock - Number(qualityOf(memory, soldKey(shop, item))))
}

// Direct calls have only the facts. Registered actions can also test a custom condition with its subject.
const facts = createRuleManager()
function open(file: ShopFile | RecipesFile, memory: RuleMemory): boolean {
  const tests = file.when ?? []
  return !tests.some((test) => test.type === 'custom') && facts.test(memory, tests, { tick: 0 })
}

/**
 * Attempts a purchase using the shop's stock and prices.
 * @param shop - Shop definition.
 * @param items - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param item - Item to buy.
 * @param count - Quantity to purchase.
 */
export function buy(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count = 1): Bought {
  return open(shop, memory) ? purchase(shop, items, memory, item, count) : 'closed'
}

function purchase(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count = 1): Bought {
  const row = shop.sells.find((one) => one.item === item)
  const product = itemOf(items, item)
  if (
    items.id !== shop.items ||
    !row ||
    !product ||
    !itemOf(items, shop.money) ||
    !Number.isSafeInteger(count) ||
    count < 1
  )
    return 'unknown'
  const price = row.price * count
  const stock = stockLeft(shop, memory, item)
  if (stock !== null && stock < count) return 'no-stock'
  if (itemCountOf(memory, shop.money) < price) return 'no-money'
  const held = itemCountOf(memory, item) - (shop.money === item ? price : 0)
  if (product.stack - held < count) return 'no-room'
  takeItem(items, memory, shop.money, price)
  giveItem(items, memory, item, count)
  addQuality(memory, soldKey(shop, item), count)
  return 'bought'
}

/**
 * Attempts a sale under the shop's trading rules.
 * @param shop - Shop definition.
 * @param items - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param item - Item to sell.
 * @param count - Quantity to sell.
 */
export function sell(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count = 1): Sold {
  return open(shop, memory) ? sale(shop, items, memory, item, count) : 'closed'
}

function sale(shop: ShopFile, items: ItemsFile, memory: RuleMemory, item: string, count = 1): Sold {
  const row = shop.buys.find((one) => one.item === item)
  const money = itemOf(items, shop.money)
  if (items.id !== shop.items || !row || !money || !itemOf(items, item) || !Number.isSafeInteger(count) || count < 1)
    return 'unknown'
  if (itemCountOf(memory, item) < count) return 'none-held'
  const price = row.price * count
  const held = itemCountOf(memory, shop.money) - (shop.money === item ? count : 0)
  // A shop cannot accept the sale unless it can pay the full price.
  if (money.stack - held < price) return 'closed'
  takeItem(items, memory, item, count)
  giveItem(items, memory, shop.money, price)
  return 'sold'
}

/**
 * Attempts to craft an item from a recipe.
 * @param recipes - Recipe collection.
 * @param items - Item definitions.
 * @param memory - Rule memory for the current run.
 * @param recipe - Recipe ID.
 */
export function craft(recipes: RecipesFile, items: ItemsFile, memory: RuleMemory, recipe: string): Crafted {
  return open(recipes, memory) ? make(recipes, items, memory, recipe) : 'closed'
}

function make(recipes: RecipesFile, items: ItemsFile, memory: RuleMemory, recipe: string): Crafted {
  const row = recipes.recipes.find((one) => one.id === recipe)
  if (items.id !== recipes.items || !row) return 'unknown'
  const { makes, from } = row
  const product = itemOf(items, makes.item)
  if (!product || from.some(({ item }) => !itemOf(items, item))) return 'unknown'
  if (from.some(({ item, count }) => itemCountOf(memory, item) < count)) return 'missing'
  const spent = from.find((one) => one.item === makes.item)?.count ?? 0
  if (product.stack - (itemCountOf(memory, makes.item) - spent) < makes.count) return 'no-room'
  for (const { item, count } of from) takeItem(items, memory, item, count)
  giveItem(items, memory, makes.item, makes.count)
  return 'crafted'
}

function registerOpen<Subject, File extends ShopFile | RecipesFile>(
  manager: RuleManager<Subject>,
  files: readonly File[],
  items: ItemsFile,
  name: 'shop.open' | 'recipes.open',
) {
  requireValid(itemsProblems(items))
  const byId = new Map<string, File>()
  for (const file of files) {
    requireValid(tradeProblems(file, items))
    if (byId.has(file.id)) throw new Error(`The id "${file.id}" is already in use.`)
    byId.set(file.id, file)
  }
  manager.registerAction(
    name,
    (event, params) => {
      const file = byId.get(params['id'] as string)
      if (!file || !manager.test(event.memory, file.when ?? [], event)) return
      const { player } = event
      feedback(event.simulation, {
        type: 'screen',
        open: file.kind === 'shop' ? 'shop' : 'crafting',
        id: file.id,
        ...(player === undefined ? {} : { player }),
      })
    },
    actions[name],
    { presentation: true },
  )
  return byId
}

/**
 * Registers shop transactions as rule actions.
 * @param manager - Rule manager receiving the actions.
 * @param shops - Shop definitions.
 * @param items - Item definitions.
 */
export function registerShopActions<Subject>(
  manager: RuleManager<Subject>,
  shops: readonly ShopFile[],
  items: ItemsFile,
): void {
  const byId = registerOpen(manager, shops, items, 'shop.open')
  for (const name of ['shop.buy', 'shop.sell'] as const) {
    const trade = name === 'shop.buy' ? purchase : sale
    manager.registerAction(
      name,
      (event, params) => {
        const shop = byId.get(params['shop'] as string)
        if (shop && manager.test(event.memory, shop.when ?? [], event))
          trade(shop, items, event.memory, params['item'] as string, params['count'] as number | undefined)
      },
      actions[name],
      { player: true },
    )
  }
}

/**
 * Registers crafting actions for recipe collections.
 * @param manager - Rule manager receiving the actions.
 * @param recipes - Recipe collections.
 * @param items - Item definitions.
 */
export function registerRecipeActions<Subject>(
  manager: RuleManager<Subject>,
  recipes: readonly RecipesFile[],
  items: ItemsFile,
): void {
  const byId = registerOpen(manager, recipes, items, 'recipes.open')
  manager.registerAction(
    'recipes.craft',
    (event, params) => {
      const file = byId.get(params['recipes'] as string)
      if (file && manager.test(event.memory, file.when ?? [], event))
        make(file, items, event.memory, params['recipe'] as string)
    },
    actions['recipes.craft'],
    { player: true },
  )
}
