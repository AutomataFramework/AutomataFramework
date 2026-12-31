import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { withoutRecordIds } from './change-file.ts'
import { addPack } from './pack.ts'
export function addMap(dir: string, always = false) {
  addPack(dir)
  const read = (id: string) => JSON.parse(readFileSync(join(dir, id + '.json'), 'utf8'))
  const write = (id: string, data: unknown) => writeFileSync(join(dir, id + '.json'), JSON.stringify(data))
  const manifest = read('automata')
  manifest.extensions.push('life', 'levels', 'paths', 'maps', 'goals')
  const pack = read('pack')
  delete pack.wheel
  pack.tabs.push({ id: 'map', type: 'map', map: 'town' })
  write('pack', pack)
  const controls = read('config/controls')
  controls.actions.push({ id: 'peek', kind: 'button', label: 'map', keys: ['KeyH'], pad: [], touch: false })
  write('config/controls', controls)
  const hud = read('screens/hud')
  hud.items = [
    { type: 'text', where: 'top-left', label: 'stars', shows: 'game.score', icon: 'star' },
    { type: 'text', where: 'top-left', label: 'time', shows: 'game.seconds', icon: 'circle' },
    { type: 'minimap', where: 'top-left', map: 'town', show: always ? { when: ['always'] } : undefined },
    { type: 'goal', goals: 'quest', where: 'top' },
  ]
  write('screens/hud', withoutRecordIds(hud))
  const places = [
    {
      id: 'east',
      name: 'eastGate',
      position2D: { x: 930, y: 225 },
      legend: 'gates',
      found: true,
      travel: { to: 'gate', arrive: 'door' },
    },
    {
      id: 'north',
      name: 'northGate',
      position2D: { x: 575, y: 60 },
      legend: 'gates',
      found: true,
      travel: { to: 'gate', arrive: 'door', when: [{ type: 'flag', name: 'open', value: true }] },
    },
    { id: 'store', name: 'smith', position2D: { x: 300, y: 350 }, legend: 'shops', found: true },
    { id: 'secret', name: 'forge', position2D: { x: 720, y: 440 }, legend: 'landmarks' },
  ]
  for (const file of [
    {
      kind: 'goals',
      id: 'quest',
      goals: [
        { id: 'side', words: 'bread', optional: true },
        { id: 'east', words: 'findEast' },
        { id: 'north', words: 'findNorth', needs: ['east'] },
      ],
    },
    {
      kind: 'places',
      id: 'gate',
      doors: [{ id: 'door', position2D: { x: 460, y: 170 }, to: 'gate', arrive: 'door' }],
      checkpoints: [],
      signs: [],
    },
    {
      kind: 'paths',
      id: 'roads',
      graph: {
        places: places.map(({ id, position2D }) => ({ id, position2D })),
        edges: [
          { from: 'east', to: 'north', cost: 1 },
          { from: 'north', to: 'store', cost: 1 },
          { from: 'east', to: 'secret', cost: 1 },
          { from: 'secret', to: 'store', cost: 1 },
        ],
      },
    },
    {
      kind: 'map',
      id: 'town',
      size: { width: 1100, height: 520 },
      paths: 'roads',
      level: 'gate',
      places,
      legend: [
        { id: 'shops', label: 'shops', glyph: 'shop' },
        { id: 'gates', label: 'gates', icon: 'spark' },
        { id: 'landmarks', label: 'landmarks', glyph: 'star' },
      ],
    },
  ]) {
    manifest.content.push({ id: file.id, kind: file.kind, path: file.id + '.json' })
    write(file.id, { format: 1, ...file })
  }
  write('automata', manifest)
}
