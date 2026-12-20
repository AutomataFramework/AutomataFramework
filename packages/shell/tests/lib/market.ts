import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { addPack } from './pack.ts'
export function addMarket(dir: string) {
  addPack(dir)
  const read = (path: string) => JSON.parse(readFileSync(join(dir, path + '.json'), 'utf8'))
  const write = (path: string, data: unknown) => writeFileSync(join(dir, path + '.json'), JSON.stringify(data))
  const manifest = read('automata')
  manifest.extensions.push('skills', 'stats', 'trade')
  const products = ['coins', 'ore', 'axe']
  for (const id of products) manifest.assets.push({ id, kind: 'image', path: id + '.png' })
  const items = read('items')
  items.items.push(
    ...products.map((id) => ({
      id,
      name: id,
      icon: id,
      kind: 'gear',
      stack: 99,
    })),
  )
  write('items', items)
  const files = [
    {
      kind: 'skills',
      id: 'tree',
      points: 'star',
      nodes: ['arm', 'reach', 'hands', 'eye', 'step', 'steady'].map((id, index) => ({
        id,
        name: id === 'steady' ? 'steadyAim' : id,
        icon: index % 2 ? 'spark' : 'boot',
        says: index < 2 ? id + 'Says' : undefined,
        cost: 1,
        at: { column: Math.floor(index / 2), row: index % 2 },
        needs: index ? [index === 1 ? 'arm' : 'reach'] : [],
      })),
    },
    {
      kind: 'stats',
      id: 'progress',
      counts: [
        { id: 'coins', label: 'coins', item: 'coins' },
        { id: 'ore', label: 'ore', item: 'ore' },
      ],
      achievements: [
        { id: 'first', name: 'firstSkill', hidden: true, icon: 'spark', says: 'reach' },
        { id: 'study', name: 'hands' },
        { id: 'explore', name: 'eye' },
      ],
    },
    {
      kind: 'shop',
      id: 'smith',
      name: 'smith',
      items: 'items',
      money: 'coins',
      sells: [
        { item: 'ore', price: 2 },
        { item: 'axe', price: 30, stock: 2 },
        { item: 'bread', price: 1 },
      ],
      buys: [
        { item: 'ore', price: 1 },
        { item: 'bread', price: 1 },
      ],
    },
    {
      kind: 'recipes',
      id: 'forge',
      name: 'forge',
      items: 'items',
      recipes: [1, 4, 6].map((count) => ({
        id: 'axe' + count,
        makes: { item: 'axe', count },
        from: [
          { item: 'ore', count },
          { item: 'bread', count: 1 },
        ],
      })),
    },
  ]
  for (const file of files) {
    manifest.content.push({ id: file.id, kind: file.kind, path: file.id + '.json' })
    write(file.id, { format: 1, ...file })
  }
  write('automata', manifest)
  const pack = read('pack')
  delete pack.wheel
  pack.tabs = [
    { id: 'skills', type: 'skills', skills: 'tree' },
    { id: 'stats', type: 'stats', stats: 'progress' },
  ]
  write('pack', pack)
  const controls = read('config/controls')
  controls.actions = [
    controls.actions.find((action: { id: string }) => action.id === 'select'),
    ...['use', 'bench'].map((id, index) => ({
      id,
      kind: 'button',
      label: index ? 'forge' : 'smith',
      keys: [index ? 'KeyF' : 'KeyE'],
      pad: ['button:' + index],
    })),
  ]
  write('config/controls', controls)
}
