import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function addPack(dir: string, play = 'slow') {
  const read = (path: string) => JSON.parse(readFileSync(join(dir, path), 'utf8'))
  const write = (path: string, value: unknown) => writeFileSync(join(dir, path), JSON.stringify(value))
  const manifest = read('automata.json')
  manifest.start = 'play'
  manifest.extensions = ['items']
  const files = [
    {
      kind: 'items',
      id: 'items',
      kinds: [
        { id: 'food', label: 'food' },
        { id: 'gear', label: 'equipment' },
      ],
      slots: [{ id: 'hand', label: 'charm' }],
      stats: [{ id: 'power', label: 'power' }],
      items: [
        {
          id: 'bread',
          name: 'loaf',
          icon: 'loaf',
          says: 'loafDescription',
          kind: 'food',
          stack: 5,
          use: { spends: true },
        },
        { id: 'star', name: 'charmStar', icon: 'spark', kind: 'gear', slot: 'hand', stack: 1, stats: { power: 2 } },
        { id: 'jump', name: 'charmBoot', icon: 'boot', kind: 'gear', slot: 'hand', stack: 1, stats: { power: 5 } },
      ],
    },
    {
      kind: 'select',
      id: 'pack',
      tabs: [
        { type: 'inventory', items: 'items', id: 'bag' },
        { type: 'equipment', items: 'items', id: 'gear' },
      ],
      wheel: { items: 'items', play },
    },
  ]
  for (const file of files) {
    const path = file.id + '.json'
    manifest.content.push({ id: file.id, kind: file.kind, path })
    write(path, { format: 1, ...file })
  }
  for (const id of ['loaf', 'spark', 'boot']) manifest.assets.push({ id, kind: 'image', path: id + '.png' })
  write('automata.json', manifest)
  const flow = read('screens/flow.json')
  flow.screens.play.select = 'pack'
  write('screens/flow.json', flow)
  const controls = read('config/controls.json')
  controls.actions.push(
    { id: 'use', kind: 'button', label: 'read', keys: ['KeyE'], pad: ['button:2'], touch: false },
    { id: 'wheel', kind: 'button', label: 'quickItems', keys: ['KeyQ'], pad: ['button:4'], touch: false },
    { id: 'select', kind: 'button', label: 'selectMenu', keys: ['KeyI'], pad: ['button:8'], touch: false },
  )
  for (const id of ['b', 'x', 'y']) controls.actions.push({ id, kind: 'button', label: id, keys: [], pad: [] })
  write('config/controls.json', controls)
}
