import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { readLightField, reflectionProbe, sceneKinds } from '@automataframework/3d/scene'
import { buildEnvironment } from '../src/index.ts'
import { coarseBakeProfile } from '../src/environment/build.ts'
import { filterFace } from '../src/light/probes/filter.ts'
import { sceneProbes } from '../src/light/probes/trace.ts'

const root = resolve(import.meta.dirname, '../../..')
const size3D = { x: 6, y: 4, z: 8 }
const component = { size3D, faces: 32 }
const prefab = {
  format: 1,
  kind: 'prefab3D',
  id: 'capture',
  objects: [{ id: 'centre', components: { reflectionProbe3D: component } }],
}

test('prefabs register strict probe settings and bounded face sizes and priorities', () => {
  const defaults = { size3D, faces: 64, priority: 0, parallax: 'box' } as const
  expect(reflectionProbe.parse({ size3D })).toEqual(defaults)
  for (const invalid of [
    { faces: 16 },
    { faces: 256 },
    { priority: -1 },
    { priority: 256 },
    { priority: 1.5 },
    { live: true },
  ])
    expect(reflectionProbe.safeParse({ size3D, ...invalid }).success).toBe(false)
  const parsed = sceneKinds.prefab3D.schema.parse(prefab)
  expect(parsed.objects[0]!.components?.reflectionProbe3D).toEqual({ ...defaults, faces: 32 })
})

test('roughness mips average linear radiance before quantization', () => {
  const pixels = new Float64Array(12)
  pixels[0] = 8
  const face = filterFace(pixels, 2)
  expect(face.length).toBe(15)
  expect(face[0]).toBe(255)
  expect([...face.subarray(12)]).toEqual([128, 0, 0])
})

test('Node and Bun bake identical six-face records, including prefab transforms, cache invalidation and removal', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'probe-bake-'))
  try {
    const folder = join(cwd, 'public')
    mkdirSync(folder)
    copyFileSync(join(root, 'docs/examples/sectors3D.json'), join(folder, 'yard.json'))
    const write = (name: string, value: unknown) => writeFileSync(join(folder, name + '.json'), JSON.stringify(value))
    write('automata', {
      content: [
        { kind: 'sectors3D', id: 'yard', path: 'yard.json' },
        { kind: 'scene3D', id: 'stage', path: 'stage.json' },
        { kind: 'prefab3D', id: 'capture', path: 'capture.json' },
      ],
    })
    write('capture', prefab)
    const stage = { format: 2, kind: 'scene3D', id: 'stage' }
    const position3D = { x: 4, y: 2, z: 3 }
    const object = { id: 'room', position3D, prefab: 'capture' }
    const file = join(folder, 'built/yard/light.bin')
    const build = () => {
      expect(buildEnvironment(cwd, undefined, coarseBakeProfile)).toEqual({ ok: true, value: ['yard'] })
      return readFileSync(file)
    }
    write('stage', { ...stage, objects: [] })
    const empty = build()
    write('stage', { ...stage, objects: [object] })
    expect(sceneProbes(cwd, 'yard')[0]!.position3D).toMatchObject(position3D)
    const bytes = build()
    expect(bytes.length - empty.length).toBe(8 + 28 + 6 * 1365 * 3)
    const field = readLightField(bytes)
    expect(field.lightmaps).toEqual(readLightField(empty).lightmaps)
    const rows = field.reflectionProbes!
    expect(Array.from(rows.subarray(4, 12))).toEqual([4, 2, 3, 3, 3, 2, 4, 32])
    expect(rows.subarray(12).some((value) => value > 0)).toBe(true)
    const broken = Buffer.from(bytes)
    broken[broken.indexOf('CUBE') + 32] = 16
    expect(() => readLightField(broken)).toThrow('Invalid reflection probe')
    rmSync(join(folder, 'built'), { recursive: true })
    execFileSync(
      'node',
      [
        '--input-type=module',
        '-e',
        `
      import { buildEnvironment, coarseBakeProfile } from './packages/world-builder/src/environment/build.ts'
      if (!buildEnvironment(process.argv[1], undefined, coarseBakeProfile).ok) throw Error('Build failed')
    `,
        cwd,
      ],
      { cwd: root },
    )
    expect(readFileSync(file).equals(bytes)).toBe(true)
    write('stage', { ...stage, objects: [] })
    expect(build().equals(empty)).toBe(true)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 90000)
