import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { paintedLightStroke, readBuiltScene, readLightField } from '@automataframework/3d/scene'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import { bakeLight, lightHash, buildSurfaces, buildWorld, compileSectors, type SectorsPlan } from '../src/index.ts'
import { paintStream } from '../src/light/paint/stream.ts'

const plan = compileSectors(example as SectorsPlan)
if (!plan.ok) throw Error(JSON.stringify(plan.problems))
const world = buildWorld(plan.value)
const shell = buildSurfaces(plan.value).shell
const scene = readBuiltScene(shell)
const mesh = scene.meshes[0]!
const stroke = paintedLightStroke.parse({
  id: 'warm',
  position3D: Array.from(mesh.positions.slice(0, 3)),
  colour: [1, 0, 0.5],
  radius: 2,
  strength: 1,
  mode: 'add',
})
const profile = { samples: 2, spacing: 8, seed: 7 }

test('linear falloff, ordered mixing, sector boundaries and saturation are computed before rounding', () => {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0])
  const first = world.sectors[0]!
  const surface = { ...mesh, positions, owner: first.floorOwner }
  const pair = { meshes: [surface, { ...surface, owner: world.sectors[1]!.floorOwner }] }
  const paint = paintedLightStroke.parse({ ...stroke, position3D: [0, 0, 0], sector: first.id })
  const dim = { ...paint, id: 'dim', mode: 'multiply' as const }
  const replace = { ...paint, id: 'replace', mode: 'replace' as const, strength: 0.5 }
  const bytes = paintStream(pair, world, [paint, dim, replace], 6)!
  expect(Array.from(bytes.slice(0, 3))).toEqual([144, 0, 56])
  expect(Array.from(bytes.slice(3, 6))).toEqual([104, 12, 52])
  expect(Array.from(bytes.slice(6))).toEqual(Array(12).fill(32))
  expect(paintStream(pair, world, [paint, paint], 6)![0]).toBe(255)
  expect(paintStream(pair, world, [{ ...replace, strength: 1 }], 6)!.slice(0, 3)).toEqual(new Uint8Array([128, 0, 64]))
  expect(paintStream(pair, world, [replace, dim, paint], 6)).not.toEqual(bytes)
})

test('a lantern lifts grey above neutral and a crease darkens it below byte 32', () => {
  const positions = new Float32Array([0, 0, 0, 2, 0, 0, 4, 0, 0])
  const lantern = paintedLightStroke.parse({ ...stroke, position3D: [0, 0, 0], colour: [1.25, 0.82, 0.4] })
  const crease = paintedLightStroke.parse({
    ...stroke,
    id: 'crease',
    position3D: [4, 0, 0],
    colour: [0.5, 0.5, 0.5],
    mode: 'multiply',
  })
  const strip = { meshes: [{ ...mesh, positions }] }
  expect(paintStream(strip, world, [], 3)).toBeUndefined()
  expect(paintStream(strip, world, [lantern, crease], 3)).toEqual(
    new Uint8Array([192, 137, 83, 32, 32, 32, 16, 16, 16]),
  )
})

test('Node and Bun bake the same painted stream and preserve every other light section', () => {
  const input = { world, shell, anatomy: shell }
  const plain = bakeLight(input, profile)
  expect(bakeLight({ ...input, paintedLight: [] }, profile)).toEqual(plain)
  const original = readLightField(plain)
  expect(original.paintedLight).toBeUndefined()
  const painted = { ...input, paintedLight: [stroke] }
  const bytes = bakeLight(painted, profile)
  const script = `
    import { sourceHook } from '../../../scripts/source-3d.ts'
    await sourceHook()
    const build = await import('../src/index.ts')
    const plan = build.compileSectors(${JSON.stringify(example)}).value
    const shell = build.buildSurfaces(plan).shell
    process.stdout.write(build.bakeLight({ world: build.buildWorld(plan), shell, anatomy: shell,
      paintedLight: [${JSON.stringify(stroke)}] }, ${JSON.stringify(profile)}))`
  const node = execFileSync('node', ['--input-type=module', '-e', script], { cwd: import.meta.dirname })
  expect(bytes).toEqual(new Uint8Array(node))
  expect(() => readLightField(bytes, lightHash(input, profile))).toThrow(/stale/)
  const light = readLightField(bytes, lightHash(painted, profile))
  expect(bytes.length - plain.length).toBe(original.sky.length * 3)
  expect(light.paintedLight!.slice(0, 3)).toEqual(new Uint8Array([160, 32, 96]))
  expect({ ...light, hash: original.hash, paintedLight: undefined }).toEqual({ ...original, paintedLight: undefined })
  const built = readBuiltScene(shell, { anatomy: shell, light })
  expect(built.meshes.flatMap((part) => Array.from(part.paintedLight!))).toEqual([...light.paintedLight!])
  expect(() => readLightField(bytes.slice(0, -1))).toThrow()
}, 60000)
