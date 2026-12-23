import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { main } from '../../../src/features/commands/registry.ts'

const sphere = { shape: 'sphere', radius: 1 }
const cases: [string, unknown[], string, string][] = [
  ['empty', [], '"shapes"', 'Add at least one shape'],
  ['capsule', [{ shape: 'capsule', height: 3, radius: 1 }], '"scale3D"', 'same scale'],
  ['mask', [{ ...sphere, mask: ['ghost'] }], '"ghost"', 'ghost'],
  ['mesh', [{ shape: 'mesh', model: 'floor' }], '"mesh"', 'hull'],
  ['missing', [sphere], '"body3D"', 'Remove this component'],
  ['region', [], '"ghost"', 'Add "ghost"'],
  ['misplaced', [sphere], 'content/physics.json', 'Move it to public/config/physics.json'],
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
      const misplaced = name === 'misplaced'
      const path = misplaced ? 'content/physics.json' : 'config/physics.json'
      if (installed) content.push({ id: 'physics', kind: 'physics3D', path })
      const manifest = {
        format: 1,
        id: 'test',
        name: 'Test',
        size: [320, 180],
        languages: ['en'],
        start: 'play',
        content,
        assets: [],
      }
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
              components: { body3D: { type: 'dynamic', shapes } },
            }
      const text = JSON.stringify({ format: 1, id: 'room', kind: 'scene3D', objects: [object] }, null, 2)
      writeFileSync(join(folder, 'content/room.json'), text)
      const lines: string[] = []
      const status = await main(['check'], { cwd, env: {}, say: (line) => lines.push(line) })
      expect(status, lines.join('\n')).toBe(field ? 1 : 0)
      if (misplaced) {
        expect(lines).toHaveLength(1)
        expect(lines[0]).toContain('public/automata.json, line 1:')
        expect(lines[0]).toContain(fix)
      } else if (field) {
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
    const lines: string[] = []
    const check = () => main(['check'], { cwd, env: {}, say: (line) => lines.push(line) })
    writeFileSync(join(folder, path), json)
    expect(await check(), lines.join('\n')).toBe(0)
    lines.length = 0
    const bad = json.replace('rayRing', 'rayRings')
    writeFileSync(join(folder, path), bad)
    expect(await check()).toBe(1)
    const line = bad.split('\n').findIndex((row) => row.includes('rayRings')) + 1
    expect(lines[0]).toContain('public/config/movement.json, line ' + line + ':')
    expect(lines[0]).toContain('rayRings')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
