import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { writePngChunks } from '../../../core/src/byte-formats/png.ts'
import { withoutRecordIds } from './change-file.ts'
import { addPack } from './pack.ts'
export function addMap(dir: string, always: boolean | 'explore' = false) {
  const explore = always === 'explore'
  addPack(dir)
  const read = (id: string) => JSON.parse(readFileSync(join(dir, id + '.json'), 'utf8'))
  const write = (id: string, data: unknown) => writeFileSync(join(dir, id + '.json'), JSON.stringify(data))
  const manifest = read('automata')
  if (explore) {
    writeFileSync(join(dir, 'bridge.png'), bridgePicture())
    manifest.assets.push({ id: 'bridge-plan', kind: 'image', path: 'bridge.png' })
  }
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
      position2D: { x: explore ? 550 : 930, y: 225 },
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
      travel: { to: 'gate', arrive: 'door', when: [{ id: 'unlocked', type: 'flag', name: 'open', value: true }] },
    },
    { id: 'store', name: 'smith', position2D: { x: 300, y: 350 }, legend: 'shops', found: true },
    { id: 'secret', name: 'forge', position2D: explore ? { x: 415, y: 290 } : { x: 720, y: 440 }, legend: 'landmarks' },
  ]
  for (const file of [
    ...(explore ? [streetPlan()] : []),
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
      ...(explore
        ? {
            format: 3,
            source: { type: 'geometry', geometry: 'plan' },
            routes: 'roads',
            floors: [
              { id: 'street', label: 'streetLevel', from: 0, to: 1 },
              { id: 'bridge', label: 'upperBridge', from: 1, to: 2, picture: 'bridge-plan' },
            ],
            fog: { mode: 'radius', radius: 100 },
          }
        : { size: { width: 1100, height: 520 }, paths: 'roads' }),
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

function streetPlan() {
  const bounds2D = { x: 0, y: 0, width: 640, height: 360 }
  const outline = [
    { x: 0, y: 0 },
    { x: 640, y: 0 },
    { x: 640, y: 360 },
    { x: 0, y: 360 },
  ]
  const floor = {
    id: 'street',
    from: 0,
    to: 1,
    areas: [{ id: 'town', kind: 'floor', loops2D: [outline] }],
    walls2D: [120, 230, 340, 450, 560].flatMap((x) => [
      { a2D: { x, y: 30 }, b2D: { x, y: 160 } },
      { a2D: { x, y: 200 }, b2D: { x, y: 320 } },
    ]),
    doors2D: [],
    lines2D: [{ a2D: { x: 0, y: 180 }, b2D: { x: 640, y: 180 } }],
  }
  return { kind: 'mapGeometry', id: 'plan', bounds2D, unit: 'pixel', floors: [floor] }
}

function bridgePicture() {
  const width = 640,
    height = 360
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2], 8)
  const stride = 1 + width * 3
  const rows = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y++) {
    const distance = Math.abs(y - 180)
    const bank = Math.max(0, distance - 60) / 6
    for (let x = 0; x < width; x++) {
      const deck = x >= 300 && x < 580
      const ripple = y % 12 < 2 && (x + (y % 24 < 12 ? 0 : 24)) % 48 < 12
      let colour = x < 320 - bank || x > 560 + bank ? 0x42584d : ripple ? 0x467381 : 0x204253
      if (distance < 32) colour = !deck ? 0x384039 : x % 14 < 2 ? 0x544432 : 0x725b43
      if (deck && Math.abs(distance - 32) <= ((x - 300) % 68 < 8 ? 6 : 2)) colour = 0xf6d393
      if (distance <= 1 && x % 18 < 10) colour = 0xfff0c4
      rows.writeUIntBE(colour, y * stride + 1 + x * 3, 3)
    }
  }
  return writePngChunks([
    { type: 'IHDR', data: header },
    { type: 'IDAT', data: deflateSync(rows) },
    { type: 'IEND', data: new Uint8Array() },
  ])
}
