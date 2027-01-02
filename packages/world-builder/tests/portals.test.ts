import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveScene, scene3D } from '@automataframework/3d/scene'
import { firstUid, type Vector3D } from '@automataframework/core'
import { bake } from '../../../scripts/characterization/bakes.ts'
import cove from '../../examples-3d/corners/public/content/cove.json' with { type: 'json' }
import { bakeLight, buildSurfaces, buildWorld, compileSectors, sectorsSchema } from '../src/index.ts'
import { coarseBakeProfile } from '../src/environment/build.ts'
import { windows } from '../src/light/portals/portals.ts'
import { sceneLighting } from '../src/light/paint/scene.ts'
import { skyAt } from '../src/light/sky.ts'
import { settings, traceProbe } from '../src/light/trace.ts'

const scene = scene3D({
  kind: 'scene3D',
  format: 2,
  id: 'room',
  uid: firstUid('scene3D', 'room'),
  objects: [
    {
      id: 'frame',
      position3D: { x: 3, y: 2, z: 0 },
      scale3D: { x: 2, y: 1, z: 1 },
      components: { lightPortal3D: { size2D: [1, 1] } },
    },
  ],
})
const portals = windows(resolveScene(scene).objects)

test('the environment builder resolves visible prefab windows in world space', () => {
  const folder = mkdtempSync(join(tmpdir(), 'portal-'))
  try {
    const root = join(folder, 'public')
    mkdirSync(root)
    const content = [
      { kind: 'scene3D', id: 'room', path: 'room.json' },
      { kind: 'prefab3D', id: 'window', path: 'window.json' },
    ]
    writeFileSync(join(root, 'automata.json'), JSON.stringify({ content }))
    writeFileSync(join(root, 'window.json'), JSON.stringify({ objects: scene.objects }))
    const parent = {
      id: 'outside',
      prefab: 'window',
      position3D: { x: 1, y: 0, z: 4 },
      rotation3D: { x: 0, y: 1, z: 0, w: 0 },
    }
    const save = (visible: boolean) =>
      writeFileSync(
        join(root, 'room.json'),
        JSON.stringify({
          ...scene,
          objects: [{ ...parent, overrides: { frame: { visible } } }],
        }),
      )
    save(true)
    expect(sceneLighting(folder, 'room').portals).toMatchObject([
      {
        centre: { x: -2, y: 2, z: 4 },
        across: { x: -2, y: 0, z: 0 },
      },
    ])
    save(false)
    expect(sceneLighting(folder, 'room')).not.toHaveProperty('portals')
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('the first ray finds a narrow sky opening, and a wall still blocks it', () => {
  expect(portals[0]!.across).toEqual({ x: 2, y: 0, z: 0 })
  const origin = { x: 3, y: 0, z: 5 }
  const options = settings.parse({ samples: 1 })
  const key = { ...options.sunKeys[0]!, colour: [0, 0, 0] as [number, number, number] }
  const rays: Vector3D[] = []
  function cast(_: Vector3D, ray: Vector3D) {
    rays.push({ ...ray })
    return undefined
  }
  const windowOnly = (_: Vector3D, direction: Vector3D) => {
    const scale = -5 / direction.z
    if (scale > 0 && Math.abs(direction.x * scale) <= 1 && Math.abs(direction.y * scale - 2) <= 0.5) return undefined
    return { normal: { x: 0, y: 0, z: 1 }, position3D: origin, distance: 1 }
  }
  expect(skyAt(windowOnly, origin).sky).toBe(0)
  expect(skyAt(windowOnly, origin, portals).sky).toBeGreaterThan(0)
  const guided = traceProbe(cast, origin, { ...options, portals }, key, 0)
  const ray = rays.at(-1)!
  expect(ray.z).toBeLessThan(0)
  expect(Math.abs((5 * ray.x) / ray.z)).toBeLessThan(1)
  expect((-5 * ray.y) / ray.z).toBeWithin(1.5, 2.5)
  expect(guided[0]).toBeGreaterThan(0)
  const blocked = traceProbe(
    () => ({ normal: { x: 0, y: 1, z: 0 }, position3D: { ...origin }, distance: 1 }),
    origin,
    { ...options, portals },
    key,
    0,
  )
  expect(blocked[0]).toBe(0)
})

function geometry(source: unknown) {
  const plan = compileSectors(sectorsSchema.parse(source))
  if (!plan.ok) throw Error(plan.problems[0]!.message)
  return { world: buildWorld(plan.value), shell: buildSurfaces(plan.value).shell }
}

test('absent means equal bytes and Node and Bun agree on the entire portal bake', () => {
  const closed = geometry(cove)
  const original = bakeLight(closed, coarseBakeProfile)
  const path = 'corners/built/cove/light.bin'
  const baseline = (name: string) => JSON.parse(readFileSync('tests/characterization/' + name + '.snap', 'utf8'))[path]
  expect(bake(path, Buffer.from(original))).toEqual({ digest: baseline('digests'), stamps: baseline('stamps') })
  expect(bakeLight({ ...closed, portals: [] }, coarseBakeProfile)).toEqual(original)
  const open = structuredClone(cove)
  Reflect.deleteProperty(open.sectors[0]!.surfaces, 'ceiling')
  open.sectors[0]!.use = 'outside'
  const input = geometry(open)
  const ordinary = bakeLight(input, coarseBakeProfile)
  const bytes = bakeLight({ ...input, portals }, coarseBakeProfile)
  expect(bytes.subarray(0, 32)).not.toEqual(ordinary.subarray(0, 32))
  expect(Buffer.from(bytes.subarray(32)).equals(ordinary.subarray(32))).toBe(false)
  const script = `
    import { sourceHook } from '../../../scripts/source-3d.ts'
    await sourceHook()
    const build = await import('../src/index.ts')
    const { windows } = await import('../src/light/portals/portals.ts')
    const { resolveScene } = await import('@automataframework/3d/scene')
    const portals = windows(resolveScene(${JSON.stringify(scene)}).objects)
    const plan = build.compileSectors(${JSON.stringify(open)}).value
    const shell = build.buildSurfaces(plan).shell
    process.stdout.write(build.bakeLight({ world: build.buildWorld(plan), shell, portals }, ${JSON.stringify(coarseBakeProfile)}))`
  const node = execFileSync('node', ['--input-type=module', '-e', script], { cwd: import.meta.dirname })
  expect(bytes).toEqual(new Uint8Array(node))
}, 60000)
