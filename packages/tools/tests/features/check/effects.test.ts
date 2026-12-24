import { glb } from '../../../../3d/tests/lib/glb.ts'
import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { gate } from '../../../src/export/check.ts'
import { effects3D } from '../../../../3d/src/scene.ts'
import { effects } from '../../../../3d/tests/fixtures/effects/effects.ts'

function game(path = 'config/effects.json') {
  const root = templateGame()
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(resolve(import.meta.dir, '../../../../3d'), join(modules, '3d'), 'junction')
  const manifest = join(root, 'public/automata.json')
  const value = JSON.parse(readFileSync(manifest, 'utf8'))
  const { id, kind } = effects
  value.content.push({ id, kind, path })
  writeFileSync(manifest, JSON.stringify(value, null, 2))
  return { root, path, file: join(root, 'public', path), id, kind }
}
test('automata check accepts an effects file in public/config', async () => {
  const { root, file } = game()
  try {
    writeFileSync(file, JSON.stringify(effects))
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('check accepts listed effects at the manifest path', async () => {
  const { root, file } = game('content/effects.json')
  try {
    writeFileSync(file, JSON.stringify(effects))
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

for (const [block, field, value, mode] of [
  ['materials', 'glow', -1],
  ['materials', 'shine', 2],
  ['materials', 'color', 'red'],
  ['lightings', 'level', 2, 'retro'],
  ['lightings', 'sun', 2, 'retro'],
  ['lightings', 'ambient', -1, 'modern'],
  ['lightings', 'sun', 9, 'modern'],
  ['lightings', 'ambient', 1, 'retro'],
  ['lightings', 'level', 1, 'modern'],
  ['lightings', 'tint', '#ffffff', 'modern'],
  ['lamps', 'strength', 0],
  ['lamps', 'radius', 65],
  ['lamps', 'cone', 90],
  ['lamps', 'flicker', 2],
  ['particles', 'count', 400],
  ['particles', 'count', 1.5],
  ['particles', 'life', 0],
  ['particles', 'size', 5],
  ['particles', 'speed', { least: 2, most: 1 }],
  ['particles', 'speed', { least: -1, most: 1 }],
  ['particles', 'speed', { least: 1, most: 101 }],
  ['particles', 'spread', 181],
  ['particles', 'direction3D', { x: 0, y: 0, z: 0 }],
  ['particles', 'gravity', -101],
  ['particles', 'colors', []],
  ['particles', 'repeat', 0.04],
  ['particles', 'repeat', 61],
  ['particles', 'seed', 2147483648],
  ['grades', 'saturation', 3],
  ['grades', 'contrast', 0.4],
  ['grades', 'litLift', 0.21],
  ['screens', 'grain', 2],
  ['screens', 'dither', -1],
  ['screens', 'scanlines', 2],
  ['screens', 'scanlineRows', 1.5],
  ['screens', 'unknown', 1],
] as const) {
  test(`check and code agree on ${block}.${field} = ${JSON.stringify(value)} (${mode ?? ''})`, async () => {
    const { root, path, file, id, kind } = game()
    try {
      const data = { format: 1 as const, id, kind, [block]: { sparks: { mode, [field]: value } } }
      const text = JSON.stringify(data, null, 2)
      writeFileSync(file, text)
      const { problems } = await gate(root)
      expect(problems).toHaveLength(1)
      const key = field === 'speed' ? (value.most > 100 ? 'most' : 'least') : field
      const line = text.split('\n').findIndex((row) => row.includes('"' + key + '"')) + 1
      expect(problems[0]).toMatchObject({ file: 'public/' + path, line })
      expect(problems[0]!.message).toContain('sparks')
      expect(problems[0]!.message).toContain(field)
      expect(() => effects3D(JSON.parse(text))).toThrow(problems[0]!.message)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}

const region = { shape: 'sphere', radius: 3 }
const hall = { id: 'hall', region, components: { lightArea3D: { lighting: 'hall-lamps' } } }
const lantern = { id: 'lantern-1', components: { lamp3D: { lamp: 'lantern' } } }
const mistakes: [string, object[], object, string, string, string][] = [
  [
    'missing lighting',
    [{ ...hall, components: { lightArea3D: { lighting: 'hall-lamp' } } }],
    {},
    '"hall-lamp"',
    'lighting',
    'Did you mean "hall-lamps"?',
  ],
  [
    'missing region',
    [{ id: 'hall', components: hall.components }],
    {},
    '"hall-lamps"',
    'no region',
    'Give it a region',
  ],
  [
    'missing lamp',
    [hall, { ...lantern, components: { lamp3D: { lamp: 'lantrn' } } }],
    {},
    '"lantrn"',
    'lamp "lantrn"',
    'Did you mean "lantern"?',
  ],
  [
    'retro lamp',
    [{ ...hall, components: { lightArea3D: { lighting: 'quay-dusk' } } }, lantern],
    {},
    '"lantern"',
    'retro way',
    '"modern" on quay-dusk',
  ],
  ['outside lamp', [lantern], {}, '"lantern"', 'outside every light area', 'Move it'],
  [
    'material without model',
    [{ id: 'coin', components: { material3D: { material: 'brass' } } }],
    {},
    '"brass"',
    'coin has material3D but no model.',
    'Give it a model.',
  ],
  [
    'model material',
    [{ id: 'coin', model: 'coin', components: { material3D: { material: 'bras' } } }],
    {},
    '"bras"',
    'material "bras"',
    'Did you mean "brass"?',
  ],
  [
    'particle material',
    [],
    { particles: { sparks: { material: 'embers' } } },
    '"embers"',
    'material "embers"',
    'Did you mean "ember"?',
  ],
  ['grade', [], { levels: { roof: { grade: 'dus' } } }, '"dus"', 'grade "dus"', 'Did you mean "dusk"?'],
  ['screen', [], { levels: { roof: { screen: 'crts' } } }, '"crts"', 'screen "crts"', 'Did you mean "crt"?'],
  ['level', [], { levels: { roofs: { grade: 'dusk' } } }, '"roofs"', 'no such level', 'Did you mean "roof"?'],
  [
    'duplicate',
    [],
    {},
    '"sparks"',
    'particle effect "sparks": config/effects.json and config/extra.json',
    'Rename one.',
  ],
]
for (const [name, objects, changes, needle, message, fix] of mistakes) {
  test('BFY-11 and BFY-12 check locates ' + name, async () => {
    const { root, file, path: effectsPath } = game()
    try {
      const manifestPath = join(root, 'public/automata.json')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      const data = { ...effects, ...changes }
      writeFileSync(file, JSON.stringify(data, null, 2))
      let target = effectsPath
      function add(id: string, kind: string, path: string, fields: object) {
        manifest.content.push({ id, kind, path })
        writeFileSync(join(root, 'public', path), JSON.stringify({ format: 1, id, kind, ...fields }, null, 2))
      }
      if (objects.length) {
        target = 'content/room.json'
        add('room', 'scene3D', target, { objects })
      }
      if (name === 'model material') {
        manifest.assets.push({ id: 'coin', kind: 'model3D', path: 'coin.glb' })
        writeFileSync(join(root, 'public/coin.glb'), glb())
      }
      if (name === 'duplicate') {
        target = 'config/extra.json'
        add('extra', 'effects3D', target, { particles: { sparks: {} } })
      }
      if (name === 'level') {
        manifest.extensions = ['life', 'levels']
        add('roof', 'places', 'content/roof.json', { doors: [], checkpoints: [], signs: [] })
      }
      writeFileSync(manifestPath, JSON.stringify(manifest))
      const line =
        readFileSync(join(root, 'public', target), 'utf8')
          .split('\n')
          .findIndex((row) => row.includes(needle)) + 1
      const result = await cli(root, ['check'])
      expect(result.code).toBe(1)
      const found = result.said.split('\n').find((row) => row.includes(message))
      expect(found, result.said).toContain('public/' + target + ', line ' + line + ':')
      expect(found).toContain(fix)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}
test('BFY-12 the same lamp passes in a modern room', async () => {
  const { root, file } = game()
  try {
    writeFileSync(file, JSON.stringify(effects))
    const path = join(root, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    const entry = { id: 'room', kind: 'scene3D', path: 'content/room.json' }
    manifest.content.push(entry)
    writeFileSync(path, JSON.stringify(manifest))
    writeFileSync(
      join(root, 'public', entry.path),
      JSON.stringify({ format: 1, id: entry.id, kind: entry.kind, objects: [hall, lantern] }),
    )
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
