import { glb } from '../../../../3d/tests/lib/glb.ts'
import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { cli } from '../../lib/tools.ts'

const sphere = { shape: 'sphere', radius: 1 }
const cases: [string, unknown[], string, string][] = [
  ['empty', [], '"shapes"', 'Add at least one shape'],
  ['capsule', [{ shape: 'capsule', height: 3, radius: 1 }], '"scale3D"', 'same scale'],
  ['mask', [{ ...sphere, mask: ['ghost'] }], '"ghost"', 'ghost'],
  ['mesh', [{ shape: 'mesh', model: 'floor' }], '"mesh"', 'hull'],
  ['missing', [sphere], '"body3D"', 'Remove this component'],
  ['region', [], '"ghost"', 'Add "ghost"'],
  ['moved', [sphere], '', ''],
  ['short', [{ shape: 'capsule', height: 1, radius: 1 }], '"shapes"', 'as tall as its diameter.'],
  ['valid', [{ ...sphere, mask: ['things'] }], '', ''],
]
for (const [name, shapes, field, fix] of cases)
  test('PHY-19 ' + name, async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'physics-'))
    try {
      const modules = join(cwd, 'node_modules/@automataframework')
      mkdirSync(modules, { recursive: true })
      const installed = name !== 'missing'
      for (const part of installed ? ['3d', 'physics'] : ['3d'])
        symlinkSync(resolve(import.meta.dirname, '../../../..', part), join(modules, part), 'junction')
      const folder = join(cwd, 'public')
      mkdirSync(join(folder, 'config'), { recursive: true })
      mkdirSync(join(folder, 'content'))
      const content = [{ id: 'room', kind: 'scene3D', path: 'content/room.json' }]
      const moved = name === 'moved'
      const path = moved ? 'content/physics.json' : 'config/physics.json'
      if (installed) content.push({ id: 'physics', kind: 'physics3D', path })
      const manifest = {
        format: 1,
        id: 'test',
        name: 'Test',
        size: [320, 180],
        languages: ['en'],
        start: 'play',
        content,
        assets: name === 'mesh' ? [{ id: 'floor', kind: 'model3D', path: 'floor.glb' }] : [],
      }
      if (name === 'mesh') writeFileSync(join(folder, 'floor.glb'), glb())
      writeFileSync(join(folder, 'automata.json'), JSON.stringify(manifest))
      writeFileSync(
        join(folder, path),
        JSON.stringify({ format: 1, id: 'physics', kind: 'physics3D', layers: ['things'] }),
      )
      const object =
        name === 'region'
          ? { id: 'ball', region: sphere, components: { region3D: { layer: 'ghost' } } }
          : {
              id: 'ball',
              scale3D: { x: name === 'capsule' ? 2 : 1, y: 1, z: 1 },
              components: { body3D: { type: 'rigidbody', shapes } },
            }
      const text = JSON.stringify({ format: 1, id: 'room', kind: 'scene3D', objects: [object] }, null, 2)
      writeFileSync(join(folder, 'content/room.json'), text)
      const { code: status, said } = await cli(cwd, ['check'])
      const lines = said.split('\n')
      expect(status, lines.join('\n')).toBe(field ? 1 : 0)
      if (field) {
        const line = text.split('\n').findIndex((row) => row.includes(field)) + (name === 'short' ? 2 : 1)
        expect(lines).toHaveLength(1)
        expect(lines[0]).toContain('public/content/room.json, line ' + line + ':')
        expect(lines[0]).toContain('ball')
        expect(lines[0]).not.toContain('..')
        expect(lines[0]).toContain(fix)
      }
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  })

test('PHY-33 movement defaults agree in code and JSON and check names the unknown field line', async () => {
  const { movement3D, physicsKinds3D } = await import('../../../../physics/src/kinds.ts')
  const data = { format: 1, id: 'movement', kind: 'movement3D', floating: { rayRing: 0.25 }, movement: { speed: 7 } }
  const json = JSON.stringify(data, null, 2)
  const settings = physicsKinds3D.movement3D.parse(JSON.parse(json))
  expect(settings).toEqual(movement3D(data))
  expect(settings.floating.hoverFrequency).toBe(3)
  expect(settings.movement.acceleration).toBe(40)
  const cwd = mkdtempSync(join(tmpdir(), 'movement-'))
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve(import.meta.dirname, '../../../../physics'), join(modules, 'physics'), 'junction')
    const folder = join(cwd, 'public')
    mkdirSync(join(folder, 'config'), { recursive: true })
    const path = 'config/movement.json'
    writeFileSync(
      join(folder, 'automata.json'),
      JSON.stringify({
        format: 1,
        id: 'test',
        name: 'Test',
        size: [320, 180],
        languages: ['en'],
        start: 'play',
        content: [{ id: 'movement', kind: 'movement3D', path }],
        assets: [],
      }),
    )
    writeFileSync(join(folder, path), json)
    const { code, said } = await cli(cwd, ['check'])
    expect(code, said).toBe(0)
    const bad = json.replace('rayRing', 'rayRings')
    writeFileSync(join(folder, path), bad)
    const result = await cli(cwd, ['check'])
    expect(result.code).toBe(1)
    const line = bad.split('\n').findIndex((row) => row.includes('rayRings')) + 1
    expect(result.said).toContain('public/config/movement.json, line ' + line + ':')
    expect(result.said).toContain('rayRings')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('check reads the opt-in 2D physics kind without a 3D scene', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'physics-2d-'))
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve(import.meta.dirname, '../../../../physics'), join(modules, 'physics'), 'junction')
    const folder = join(cwd, 'public')
    mkdirSync(join(folder, 'config'), { recursive: true })
    const path = 'config/physics.json'
    const settings = { id: 'physics', kind: 'physics2D', format: 1, pixelsPerMetre: 16 }
    const manifest = {
      format: 1,
      id: 'test',
      name: 'Test',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      assets: [],
      content: [{ id: settings.id, kind: settings.kind, path }],
    }
    writeFileSync(join(folder, 'automata.json'), JSON.stringify(manifest))
    writeFileSync(join(folder, path), JSON.stringify(settings))
    const result = await cli(cwd, ['check'])
    expect(result.code, result.said).toBe(0)
    writeFileSync(join(folder, path), JSON.stringify({ ...settings, pixelsPerMetre: 0 }))
    const bad = await cli(cwd, ['check'])
    expect(bad.code).toBe(1)
    expect(bad.said).toContain('pixelsPerMetre')
    const movement = { id: 'walk', kind: 'movement2D', path: 'config/walk.json' }
    manifest.content.push(movement)
    writeFileSync(join(folder, 'automata.json'), JSON.stringify(manifest))
    writeFileSync(
      join(folder, movement.path),
      JSON.stringify({ id: movement.id, kind: movement.kind, format: 1, mode: 'topDown' }, null, 2),
    )
    writeFileSync(join(folder, path), JSON.stringify(settings))
    const wrong = await cli(cwd, ['check'])
    expect(wrong.code).toBe(1)
    expect(wrong.said).toContain('public/config/walk.json, line 5:')
    expect(wrong.said).toContain('gravity2D')
    writeFileSync(join(folder, path), JSON.stringify({ ...settings, gravity2D: { x: 0, y: 0 } }))
    const valid = await cli(cwd, ['check'])
    expect(valid.code, valid.said).toBe(0)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
