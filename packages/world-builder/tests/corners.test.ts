import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { paintedLightStroke, readBuiltScene, readLightField } from '@automataframework/3d/scene'
import cove from '../../examples-3d/corners/public/content/cove.json' with { type: 'json' }
import { bakeLight, buildColliders, buildSurfaces, buildWorld, compileSectors, sectorsSchema } from '../src/index.ts'
import { coarseBakeProfile } from '../src/environment/build.ts'
import { bakeNavigationMesh3D } from '../src/navigation/mesh.ts'

function compile(source: unknown) {
  const plan = compileSectors(sectorsSchema.parse(source))
  if (!plan.ok) throw Error(plan.problems[0]!.message)
  return plan.value
}

function geometry(source: unknown) {
  const plan = compile(source)
  return { world: buildWorld(plan), shell: buildSurfaces(plan).shell }
}

test('omitted and disabled corner occlusion emit no stream or extra mesh fields', () => {
  const { bake, ...plain } = cove
  const original = geometry(plain)
  const disabled = geometry({ ...plain, bake: { cornerOcclusion: false } })
  expect(geometry({ ...plain, bake }).world.revision).not.toBe(original.world.revision)
  expect(disabled.shell).toEqual(original.shell)
  const bytes = [original, disabled].map((input) => {
    expect(input.world).not.toHaveProperty('bake')
    const data = bakeLight(input, coarseBakeProfile)
    const light = readLightField(data)
    expect(light).not.toHaveProperty('cornerOcclusion')
    for (const mesh of readBuiltScene(input.shell, { light }).meshes) expect(mesh).not.toHaveProperty('cornerOcclusion')
    return data
  })
  // The revision hashes explicit author settings. Only the provenance may differ.
  expect(bytes[0]!.subarray(32)).toEqual(bytes[1]!.subarray(32))
})

test('corner occlusion subdivides visual surfaces without changing colliders or navigation', () => {
  const source = { ...cove, navigationMesh: true }
  const on = compile({ ...source, bake: { cornerOcclusion: true } })
  const off = compile({ ...source, bake: { cornerOcclusion: false } })
  function vertexCount(plan: typeof on) {
    const { meshes } = readBuiltScene(buildSurfaces(plan).shell)
    return meshes.reduce((count, mesh) => count + mesh.positions.length / 3, 0)
  }
  expect(vertexCount(on)).toBeGreaterThan(vertexCount(off))
  expect(buildColliders(on).bodies).toEqual(buildColliders(off).bodies)
  expect(bakeNavigationMesh3D(on)).toEqual(bakeNavigationMesh3D(off))
})

test('Node and Bun bake identical cove bytes and keep open walls and floors brighter than their joints', () => {
  const input = geometry(cove)
  const bytes = bakeLight(input, coarseBakeProfile)
  const script = `
    import { sourceHook } from '../../../scripts/source-3d.ts'
    await sourceHook()
    const build = await import('../src/index.ts')
    const plan = build.compileSectors(${JSON.stringify(cove)}).value
    const shell = build.buildSurfaces(plan).shell
    process.stdout.write(build.bakeLight({world: build.buildWorld(plan), shell}, ${JSON.stringify(coarseBakeProfile)}))`
  const node = execFileSync('node', ['--input-type=module', '-e', script], { cwd: import.meta.dirname })
  expect(bytes).toEqual(new Uint8Array(node))
  const light = readLightField(bytes)
  const { meshes } = readBuiltScene(input.shell, { light })
  expect(light.cornerOcclusion).toHaveLength(light.sky.length)
  expect(meshes.flatMap((mesh) => [...mesh.cornerOcclusion!])).toEqual([...light.cornerOcclusion!])
  const joints = [],
    open = [],
    floor = [],
    wall = []
  for (const mesh of meshes) {
    for (const [index, value] of mesh.cornerOcclusion!.entries()) {
      const [x, y, z] = mesh.positions.subarray(index * 3, index * 3 + 3)
      if (mesh.owner === input.world.owners['room-2']) {
        if (x === 2 && y === 1.75) joints.push(value)
        if (x === 3 && y === 1.75) open.push(value)
        if (x === 3 && y === 0) wall.push(value)
      }
      if (mesh.owner === input.world.owners['room-floor'] && x! > 2 && x! < 4 && z! > 2 && z! < 5) floor.push(value)
    }
  }
  for (const values of [joints, open, floor, wall]) expect(values.length).toBeGreaterThan(0)
  expect(Math.max(...joints)).toBeLessThan(Math.min(...open))
  expect(Math.max(...wall)).toBeLessThan(Math.min(...floor))
  expect(Math.min(...open, ...floor)).toBe(255)
  const short = { ...light, cornerOcclusion: light.cornerOcclusion!.slice(1) }
  expect(() => readBuiltScene(input.shell, { light: short })).toThrow(/Lighting/)
}, 30000)

test('paint and corner streams coexist without displacing the indirect light or atlas', () => {
  const input = geometry(cove)
  const plain = bakeLight(input, coarseBakeProfile)
  const stroke = paintedLightStroke.parse({
    id: 'warm',
    position3D: [3, 0, 0],
    radius: 2,
    colour: [1, 0, 0],
    strength: 1,
    mode: 'add',
  })
  const bytes = bakeLight({ ...input, paintedLight: [stroke] }, coarseBakeProfile)
  const light = readLightField(bytes)
  const original = readLightField(plain)
  expect(bytes.length - plain.length).toBe(original.sky.length * 3)
  expect(light.paintedLight).toHaveLength(original.sky.length * 3)
  expect(light.cornerOcclusion).toEqual(original.cornerOcclusion)
  expect(light.indirectCoefficients).toEqual(original.indirectCoefficients)
  expect(light.lightmaps).toEqual(original.lightmaps)
  expect(() => readLightField(bytes.slice(0, -1))).toThrow()
})
