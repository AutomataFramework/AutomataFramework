import { test, expect } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readBuiltScene3D } from '@automataframework/3d/scene'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  buildEnvironment3D,
  checkBuiltEnvironment3D,
  coarseBakeProfile3D,
  buildSurfaces3D,
  packAnatomy3D,
  auditAnatomy3D,
  compileSectors3D,
  lightOcclusion3D,
  validatePlacements3D,
  lightHash3D,
  kitLibrary3D,
  type SectorsPlan3D,
} from '../src/index.ts'
import { readBuiltWorld3D } from '../../worlds/src/index.ts'
import { bakeSky } from '../src/features/light-sky/sky.ts'
import { hash as manifestHash } from '../src/features/picture-classes/manifest.ts'
import { resize } from '../src/features/picture-classes/classes.ts'
const folder = (cwd: string) => join(cwd, 'public/built/courtyard')
const snapshot = (cwd: string) =>
  Object.fromEntries(
    readdirSync(folder(cwd))
      .toSorted()
      .map((name) => [name, readFileSync(join(folder(cwd), name))]),
  )
const manifestJson = (value: unknown) => JSON.stringify(value) + '\n'
function copyCourtyard(cwd: string) {
  for (const item of ['automata.json', 'content', 'models', 'textures'])
    cpSync(join(import.meta.dir, '../../examples-3d/camera/public', item), join(cwd, 'public', item), {
      recursive: true,
    })
}

test('a valid version 2 canopy manifest is stale and rebuilds with tree-local crowns', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'canopy-'))
  try {
    copyCourtyard(cwd)
    const content = [{ id: 'courtyard', kind: 'sectors3D', path: 'content/courtyard.json' }]
    const check = () => checkBuiltEnvironment3D(cwd, content, coarseBakeProfile3D)
    const build = () => buildEnvironment3D(cwd, undefined, coarseBakeProfile3D)
    expect(build().ok).toBe(true)
    const path = join(folder(cwd), 'manifest.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    delete manifest.sha256
    manifest.canopyVersion = 2
    writeFileSync(path, manifestJson({ ...manifest, sha256: manifestHash(manifestJson(manifest)) }))
    expect(check()).toMatchObject([{ file: 'built/courtyard/manifest.json' }])
    expect(build()).toEqual({ ok: true, value: ['courtyard'] })
    expect(JSON.parse(readFileSync(path, 'utf8')).canopyVersion).toBe(3)
    expect(check()).toEqual([])
  } finally {
    rmSync(cwd, { force: true, recursive: true })
  }
}, 30000)

test('RST-18 and RST-21 all four layers reproduce and every output is checked', () => {
  const root = mkdtempSync(join(tmpdir(), 'layers-'))
  try {
    const a = join(root, 'first'),
      b = join(root, 'second/deeper')
    const content = [{ id: 'courtyard', kind: 'sectors3D', path: 'content/courtyard.json' }]
    const check = () => checkBuiltEnvironment3D(a, content, coarseBakeProfile3D)
    const build = () => buildEnvironment3D(a, undefined, coarseBakeProfile3D)
    copyCourtyard(a)
    copyCourtyard(b)
    expect(build()).toEqual({ ok: true, value: ['courtyard'] })
    expect(check()).toEqual([])
    const first = snapshot(a)
    const json = (name: string) => JSON.parse(first[name]!.toString())
    const manifest = json('manifest.json')
    expect(manifest.sources.map((source: { path: string }) => source.path)).toContain('public/models/tree/model.glb')
    const { bodies } = readBuiltWorld3D(json('world.json'), json('colliders.json'))
    expect(bodies.find((item) => item.id === 'tree-1')).toMatchObject({
      fadeable: true,
      body3D: { shapes: [{ layer: 'props' }] },
    })
    expect(json('splats.json')).toHaveLength(3)
    expect(json('assets.json')[0].position3D).toEqual([-1.1, 0, -3.4])
    for (const [name, bytes] of Object.entries(first)) {
      const file = join(folder(a), name)
      rmSync(file)
      expect(check()[0]?.message).toContain(name + ' is missing')
      writeFileSync(file, Buffer.concat([bytes, Buffer.from('!')]))
      expect(check()[0]?.message).toContain(name + ' was changed by hand')
      writeFileSync(file, bytes)
    }
    rmSync(folder(a), { recursive: true })
    expect(build().ok).toBe(true)
    expect(snapshot(a)).toEqual(first)
    execFileSync(process.execPath, [
      '-e',
      `import {buildEnvironment3D,coarseBakeProfile3D} from './packages/build-3d/src/index.ts';if(!buildEnvironment3D(process.argv[1],undefined,coarseBakeProfile3D).ok)process.exit(1)`,
      b,
    ])
    expect(snapshot(b)).toEqual(first)
    const path = join(a, 'public', content[0]!.path)
    const plan = JSON.parse(readFileSync(path, 'utf8'))
    const shell = first['shell.glb']!,
      anatomy = first['anatomy.glb']!
    const scene = readBuiltScene3D(shell, { anatomy })
    const hit = () =>
      lightOcclusion3D(scene, validatePlacements3D(a, plan).geometry, anatomy)(
        { x: -1.1, y: 1, z: -4.2 },
        { x: 0, y: 0, z: 1 },
        1,
      )
    expect(hit()).toBeDefined()
    const staticHash = lightHash3D(
      { world: json('world.json'), shell, anatomy, assets: validatePlacements3D(a, plan).geometry },
      coarseBakeProfile3D,
    )
    expect(first['light.bin']!.subarray(0, 32).equals(staticHash)).toBe(true)
    for (const item of plan.assets) item.moving = true
    expect(hit()).toBeUndefined()
    writeFileSync(path, JSON.stringify(plan))
    expect(build().ok).toBe(true)
    const moving = snapshot(a)
    const hash = lightHash3D(
      {
        world: JSON.parse(moving['world.json']!.toString()),
        shell: moving['shell.glb']!,
        anatomy: moving['anatomy.glb']!,
      },
      coarseBakeProfile3D,
    )
    expect(moving['light.bin']!.subarray(0, 32).equals(hash)).toBe(true)
    const changed = JSON.parse(moving['colliders.json']!.toString())
    expect(changed.revision).not.toBe(json('colliders.json').revision)
    expect(changed.bodies).toEqual(json('colliders.json').bodies)
    plan.splats = plan.assets = plan.anatomy = plan.decals = []
    writeFileSync(path, JSON.stringify(plan))
    expect(build().ok).toBe(true)
    expect(Object.keys(snapshot(a))).toEqual([
      'colliders.json',
      'light.bin',
      'manifest.json',
      'shell.glb',
      'world.json',
    ])
  } finally {
    rmSync(root, { force: true, recursive: true })
  }
}, 30000)
test('RST-30 moving kits clear the frame and never occlude baked light', () => {
  const kits = kitLibrary3D()
  for (const [kit, frame, opening, x] of [
    ['door-leaf', 'door-frame', 'door', 2],
    ['shutters', 'window-frame', 'view', 5],
  ] as const) {
    for (const limit of ['min', 'neutral', 'max'] as const) {
      const plan = structuredClone(example) as SectorsPlan3D
      const depth = kits.find((item) => item.id === kit)!.parameters.depth![limit]
      plan.anatomy = [frame, kit].map((name) => ({
        id: name,
        kit: name,
        on: 'opening:' + opening,
        parameters: { depth },
      }))
      const result = compileSectors3D(plan)
      if (!result.ok) throw Error(JSON.stringify(result.problems))
      const { entries, anatomy, shell } = packAnatomy3D(result.value)
      expect(auditAnatomy3D(entries, shell)).toEqual([])
      const scene = readBuiltScene3D(buildSurfaces3D(result.value).shell, { anatomy })
      const cast = lightOcclusion3D(scene, [], anatomy)
      const forward = { x: 0, y: 0, z: 1 }
      expect(cast({ x, y: opening === 'door' ? 1 : 2, z: 5 }, forward, 2)).toBeUndefined()
      expect(cast({ x: x - 0.96, y: 1.5, z: 5 }, forward, 2)).toBeDefined()
      const group = entries[1]!.groups[0]!
      group.positions = group.positions.map((value, index) => (index % 3 === 0 ? value + 0.018 : value))
      expect(auditAnatomy3D(entries, shell).join(' ')).toContain('15 mm')
    }
  }
})
test('resizing clamps fractional footprints on the last row and column', () => {
  const pixels = new Uint8Array(21 * 21 * 4).fill(255)
  expect(resize({ width: 21, height: 21, pixels }, 19, 19).pixels.every((value) => value === 255)).toBe(true)
})

test('RST-30 only the packed trim is recessed at the wall and floor', () => {
  const source = compileSectors3D({
    ...(example as SectorsPlan3D),
    anatomy: [{ id: 'base', kit: 'curb', on: 'edge:yard/0' }],
  })
  if (!source.ok) throw Error(JSON.stringify(source.problems))
  const pack = packAnatomy3D(source.value)
  expect(auditAnatomy3D(pack.entries, pack.shell)).toEqual([])
  const scene = readBuiltScene3D(buildSurfaces3D(source.value).shell, { anatomy: pack.anatomy })
  const solid = pack.entries[0]!.groups[0]!.positions
  const drawn = scene.meshes.at(-1)!.positions
  for (const axis of [1, 2]) {
    expect(Math.min(...solid.filter((_, index) => index % 3 === axis))).toBe(0)
    expect(Math.min(...drawn.filter((_, index) => index % 3 === axis))).toBeCloseTo(-0.004, 6)
  }
})
test('RST-20 a nearby wall subtly shades floor and ceiling corners without closing the sky', () => {
  const source = compileSectors3D(example as SectorsPlan3D)
  if (!source.ok) throw Error(JSON.stringify(source.problems))
  const scene = readBuiltScene3D(buildSurfaces3D(source.value).shell)
  const floors = scene.meshes.filter((mesh) => Math.abs(mesh.normals[1]!) === 1)
  expect(floors.some((mesh) => mesh.normals[1] === -1)).toBe(true)
  const sample = (distance: number) =>
    bakeSky({ meshes: floors }, (position3D, direction, limit) =>
      direction.y === 0 && distance < (limit ?? Infinity)
        ? { position3D, normal: { x: 1, y: 0, z: 0 }, distance }
        : undefined,
    )
  expect(new Set(sample(0.001).sky)).toEqual(new Set([247]))
  expect(new Set(sample(0.09).sky)).toEqual(new Set([253]))
  expect(new Set(sample(0.2).sky)).toEqual(new Set([255]))
})
