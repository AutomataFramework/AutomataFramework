import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { gate } from '../../../src/features/commands/check.ts'
import { effects3D } from '../../../../3d/src/scene.ts'
import { effects } from '../../../../3d/tests/fixtures/effects/effects.ts'

function game(path = 'config/effects.json') {
  const root = templateGame()
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(resolve(import.meta.dir, '../../../../3d'), join(modules, '3d'), 'dir')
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

test('check sends misplaced effects back to public/config', async () => {
  const { root, file } = game('content/effects.json')
  try {
    writeFileSync(file, JSON.stringify(effects))
    const result = await cli(root, ['check'])
    expect(result.code).toBe(1)
    expect(result.said).toContain('Move it to public/config/effects.json')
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
