import { kinds as coreKinds } from './kinds.ts'

const common = { name: 'name', icon: 'icon', kind: 'goods', stack: 9 }
const tool = { ...common, kind: 'tool', slot: 'hand', stack: 1 }
const label = (id: string) => ({ id, label: id })
export const pack = coreKinds.items.parse({
  format: 1,
  kind: 'items',
  id: 'pack',
  kinds: ['goods', 'tool'].map(label),
  slots: [label('hand')],
  stats: ['attack', 'warmth', 'speed'].map(label),
  items: [
    { ...common, id: 'apple', use: { spends: true } },
    { ...common, id: 'coin', stack: 99 },
    { ...common, id: 'point' },
    { ...common, id: 'ore' },
    { ...common, id: 'stick' },
    { ...tool, id: 'axe', stats: { attack: 2, warmth: -1, speed: 1 } },
    { ...tool, id: 'pick', stats: { attack: 3, speed: 1 } },
  ],
})
export const skills = coreKinds.skills.parse({
  format: 1,
  kind: 'skills',
  id: 'tree',
  points: 'point',
  nodes: [
    { id: 'arm', name: 'arm', icon: 'arm', cost: 1, at: { row: 0, column: 0 } },
    { id: 'reach', name: 'reach', icon: 'reach', cost: 2, needs: ['arm'], at: { row: 0, column: 1 } },
  ],
})
export const shop = coreKinds.shop.parse({
  format: 1,
  kind: 'shop',
  id: 'smith',
  items: 'pack',
  money: 'coin',
  name: 'shop',
  when: [{ type: 'flag', name: 'near', value: true }],
  sells: [
    { item: 'axe', price: 12, stock: 1 },
    { item: 'apple', price: 2 },
  ],
  buys: [{ item: 'ore', price: 3 }],
})
export const recipes = coreKinds.recipes.parse({
  format: 1,
  kind: 'recipes',
  id: 'forge',
  items: 'pack',
  name: 'workshop',
  recipes: [
    {
      id: 'make',
      makes: { item: 'pick', count: 1 },
      from: [
        { item: 'ore', count: 2 },
        { item: 'stick', count: 1 },
      ],
    },
  ],
})
