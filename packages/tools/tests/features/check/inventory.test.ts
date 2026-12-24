import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, fires, templateGame } from '../../lib/tools.ts'

const action = (name: string, params: object) => ({ type: 'custom', name, params })
const item = { id: 'ore', kind: 'tool', icon: 'bag', name: 'gameName', stack: 9 }
const pack = {
  kind: 'items',
  id: 'pack',
  kinds: [{ id: 'tool', label: 'gameName' }],
  items: [item, { ...item, id: 'coin' }],
}
const arm = { id: 'arm', icon: 'bag', name: 'gameName', cost: 1, at: { column: 0, row: 0 } }
const reach = { ...arm, id: 'reach', at: { column: 1, row: 0 }, needs: ['arm'] }
const tree = { kind: 'skills', id: 'tree', points: 'coin', nodes: [arm, reach] }
const shop = {
  kind: 'shop',
  id: 'shop',
  items: 'pack',
  name: 'gameName',
  money: 'coin',
  sells: [{ item: 'ore', price: 2 }],
  buys: [],
}
const recipe = { id: 'make', makes: { item: 'ore', count: 1 }, from: [{ item: 'coin', count: 2 }] }
const book = { kind: 'recipes', id: 'book', items: 'pack', name: 'gameName', recipes: [recipe] }

async function check(...files: { id: string; kind: string; [key: string]: unknown }[]) {
  const dir = templateGame()
  fires(dir, 'start')
  const top = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(top, 'utf8')) as { content: unknown[]; assets: unknown[] }
  writeFileSync(join(dir, 'public/bag.png'), new Uint8Array([1]))
  manifest.assets.push({ id: 'bag', kind: 'image', path: 'bag.png' })
  for (const file of files) {
    const path = `content/${file.id}.json`
    manifest.content.push({ id: file.id, kind: file.kind, path })
    writeFileSync(join(dir, 'public', path), JSON.stringify({ format: 1, ...file }, null, 2))
  }
  writeFileSync(
    top,
    JSON.stringify({ ...manifest, extensions: ['items', 'skills', 'trade', 'stats', 'maps', 'levels', 'life'] }),
  )
  return cli(dir, ['check'])
}

test('B13: check locates duplicate items, an unknown slot and a zero stack with fixes', async () => {
  const result = await check({ ...pack, items: [item, { ...item, slot: 'head', stack: 0 }] })
  expect(result.code).toBe(1)
  expect(result.said).toContain('public/content/pack.json, line 20: "items.1.id" repeats the id "ore". Give each entry')
  expect(result.said).toContain(
    'public/content/pack.json, line 24: "stack" is 0, but the least it can be is 1. Make it 1 or more.',
  )
  expect(result.said).toContain(
    'public/content/pack.json, line 25: "items.1.slot" names an unknown slot "head". Use an id from "slots".',
  )
})

test('B15: check names both skills in a cycle and in a shared cell', async () => {
  const result = await check({
    ...tree,
    nodes: [
      { ...arm, needs: ['reach'] },
      { ...reach, at: arm.at },
    ],
  })
  expect(result.code).toBe(1)
  expect(result.said).toContain('puts "reach" in the same cell as "arm". Change its column or row.')
  expect(result.said).toContain('makes "arm" need itself through "reach". Remove "arm" from "needs" on "reach".')
})

test('check resolves points, money, ingredients, messages and icons across files', async () => {
  expect((await check(pack, tree, shop, book)).code).toBe(0)
  const result = await check({ ...pack, items: [{ ...item, icon: 'absent', says: 'missingWord' }] }, tree, shop, book)
  expect(result.said).toContain('No image asset named "absent" is listed.')
  expect(result.said).toContain('It names the word "missingWord"')
  expect(result.said).toContain('"points" names an unknown points item "coin"')
  expect(result.said).toContain('"money" names an unknown item "coin"')
  expect(result.said).toContain('"recipes.0.from.0.item" names an unknown item "coin"')
})

test('check verifies framework action names, positive counts and targets within the selected file', async () => {
  const actions = [
    action('items.give', { id: 'iron' }),
    action('items.take', { id: 'ore', count: 0 }),
    action('equipment.unequip', { slot: 'hand' }),
    action('skills.unlock', { id: 'jump' }),
    action('shop.sell', { shop: 'shop', item: 'ore' }),
    action('recipes.craft', { recipes: 'book', recipe: 'wrong' }),
    action('shop.byu', {}),
  ]
  // oxlint-disable-next-line no-thenable -- rule actions
  const rules = [{ id: 'trade', trigger: 'start', when: [], then: actions }]
  const result = await check(pack, tree, shop, book, { id: 'actions', kind: 'rules', rules })
  expect(result.said).toContain('No item named "iron"')
  expect(result.said).toContain('Set "count" to a whole number of 1 or more.')
  expect(result.said).toContain('No slot named "hand"')
  expect(result.said).toContain('No skill named "jump"')
  expect(result.said).toContain('Use an item in "shop" under "buys".')
  expect(result.said).toContain('Use a recipe in "book".')
  expect(result.said).toContain('Did you mean "shop.buy"?')
})

test('writing a framework fact warns without rejecting a rule that sets a base stat', async () => {
  const actions = [{ type: 'setQuality', name: 'stat.attack', value: 2 }]
  // oxlint-disable-next-line no-thenable -- rule actions
  const rules = [{ id: 'base', trigger: 'start', when: [], then: actions }]
  const result = await check({ id: 'actions', kind: 'rules', rules })
  expect(result.code).toBe(0)
  expect(result.said).toContain('The framework also writes "stat.attack".')
})

test('check warns about reserved map and achievement facts and rejects item-prefixed equipment actions', async () => {
  const actions = [
    { type: 'setFlag', name: 'map.town.found.home', value: true },
    { type: 'setFlag', name: 'achievement.found', value: true },
    action('items.equip', { id: 'ore' }),
    action('items.unequip', { slot: 'hand' }),
  ]
  // oxlint-disable-next-line no-thenable -- rule actions
  const rules = [{ id: 'visit', trigger: 'start', when: [], then: actions }]
  const result = await check(pack, { id: 'actions', kind: 'rules', rules })
  expect(result.code).toBe(1)
  expect(result.said).toContain('The framework also writes "map.town.found.home".')
  expect(result.said).toContain('The framework also writes "achievement.found".')
  expect(result.said).toContain('Unknown framework action "items.equip".')
  expect(result.said).toContain('Unknown framework action "items.unequip".')
})
