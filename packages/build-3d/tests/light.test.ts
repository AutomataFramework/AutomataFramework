import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readLightField3D, irradianceAt3D, readBuiltScene3D } from '@automataframework/3d/scene'
import example from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  bakeLight3D,
  lightHash3D,
  buildSurfaces3D,
  buildWorld3D,
  compileSectors3D,
  lightOcclusion3D,
  skyAt3D,
  type SectorsPlan3D,
  type LightOptions3D,
} from '../src/index.ts'

function geometry(plan = structuredClone(example) as SectorsPlan3D) {
  const result = compileSectors3D(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return { world: buildWorld3D(result.value), shell: buildSurfaces3D(result.value).shell }
}
test('RST-20 sky visibility in the open, under a ceiling, under a roof opening and beside a window', () => {
  const cast = lightOcclusion3D(readBuiltScene3D(geometry().shell))
  expect(skyAt3D(cast, { x: 4, y: 5, z: 3 }).sky).toBe(255)
  expect(skyAt3D(cast, { x: 2, y: 1, z: 9 }).sky).toBe(0)
  const plan = structuredClone(example) as SectorsPlan3D
  plan.sectors[1]!.holes2D = [
    [
      [3, 7],
      [3, 9],
      [5, 9],
      [5, 7],
    ],
  ]
  const roof = lightOcclusion3D(readBuiltScene3D(geometry(plan).shell))
  const opening = skyAt3D(roof, { x: 4, y: 3, z: 8 })
  const view = skyAt3D(cast, { x: 5, y: 1.5, z: 6.5 })
  expect(Math.abs(opening.sky - 128)).toBeLessThanOrEqual(8)
  expect(Math.abs(view.sky - 48)).toBeLessThanOrEqual(8)
  expect(view.bentNormals).not.toEqual([0, 127])
})
test('RST-20 probes gather lamps and blend day and night in linear RGB', () => {
  const plan = structuredClone(example) as SectorsPlan3D
  plan.openings = []
  plan.reach = []
  const input = geometry(plan)
  const field = readLightField3D(bakeLight3D(input))
  const up = { x: 0, y: 1, z: 0 },
    room = { x: 3, y: 1, z: 9 },
    yard = { x: 3, y: 1, z: 3 }
  expect(Object.keys(field.lightmaps!).toSorted()).toEqual(['north', 'south'])
  expect(field.coefficients.length).toBe(field.positions3D.length * 27 * 3)
  expect(irradianceAt3D(field, room, up)).toEqual([0, 0, 0])
  const day = irradianceAt3D(field, yard, up, 'day'),
    night = irradianceAt3D(field, yard, up, 'night')
  expect(day[0]!).toBeGreaterThan(night[0]!)
  const blend = irradianceAt3D(field, yard, up, { from: 'night', to: 'day', mix: 0.25 })
  blend.forEach((value, index) => expect(value).toBeCloseTo(night[index]! * 0.75 + day[index]! * 0.25))
  const lit = readLightField3D(
    bakeLight3D(input, { samples: 8, lamps: [{ position3D: { ...room, y: 3 }, colour: [4, 2, 1], radius: 0.1 }] }),
  )
  expect(irradianceAt3D(lit, room, up)[0]!).toBeGreaterThan(0)
  expect(irradianceAt3D(lit, room, { x: 0, y: -1, z: 0 })[0]!).toBeGreaterThan(0)
}, 60000)
test('RST-18 the hash covers the revision, geometry and settings and both runtimes write identical bytes', () => {
  const source = geometry()
  const input = { ...source, anatomy: source.shell }
  const options: LightOptions3D = {
    seed: 17,
    samples: 5,
    spacing: 3,
    lamps: [],
    sunKeys: [{ name: 'warm', direction: { x: 1, y: 1, z: 0 }, colour: [2, 1, 1], sky: [1, 1, 1] }],
  }
  const bytes = bakeLight3D(input, options)
  const digest = createHash('sha256')
    .update(source.world.revision)
    .update(input.shell)
    .update(input.anatomy)
    .update(JSON.stringify(options))
    .digest()
  expect(bytes.slice(0, 32)).toEqual(new Uint8Array(digest))
  expect(bytes).toEqual(bakeLight3D(input, options))
  const script = `
    import { sourceHook } from '../../../scripts/source-3d.ts'
    await sourceHook()
    const build = await import('../src/index.ts')
    const plan = build.compileSectors3D(${JSON.stringify(example)}).value
    const shell = build.buildSurfaces3D(plan).shell
    process.stdout.write(build.bakeLight3D({ world: build.buildWorld3D(plan), shell, anatomy: shell }, ${JSON.stringify(options)}))`
  const nodeBytes = execFileSync('node', ['--input-type=module', '-e', script], { cwd: import.meta.dirname })
  expect(bytes).toEqual(new Uint8Array(nodeBytes))
  const light = readLightField3D(bytes, digest)
  expect(light.sunKeys).toEqual(['warm'])
  expect(light.lightmaps).toEqual(readLightField3D(nodeBytes).lightmaps)
  const scene = readBuiltScene3D(input.shell, { anatomy: input.anatomy, light })
  expect(scene.meshes.flatMap((mesh) => Array.from(mesh.sky))).toEqual([...light.sky])
  expect(scene.meshes.flatMap((mesh) => Array.from(mesh.bentNormals))).toEqual([...light.bentNormals])
  expect(() => readLightField3D(bytes, lightHash3D(input, { ...options, samples: 6 }))).toThrow(/stale/)
  expect(() => readLightField3D(bytes.slice(0, -1))).toThrow()
  expect(() => readLightField3D(new Uint8Array(52))).toThrow()
  expect(readLightField3D(new Uint8Array([...bytes, 1, 2, 3]))).toEqual(light)
}, 60000)

test('RST-20 portal density increases and moving door state leaves baked bytes unchanged', () => {
  const input = geometry()
  const options = { samples: 4 }
  const bytes = bakeLight3D(input, options)
  const { positions3D } = readLightField3D(bytes)
  expect(positions3D).toContainEqual({ x: 1, y: 1, z: 1 })
  expect(positions3D).toContainEqual({ x: 1.5, y: 0.5, z: 5.5 })
  expect(positions3D).toContainEqual({ x: 2.5, y: 0.5, z: 5.5 })
  input.world.portals.find((portal) => portal.id === 'door')!.door!.closed = true
  expect(bakeLight3D(input, options)).toEqual(bytes)
  const changed = readLightField3D(bakeLight3D(input, { ...options, seed: 99 }))
  expect(changed.coefficients).not.toEqual(readLightField3D(bytes).coefficients)
  expect(() => bakeLight3D(input, { samples: 0 })).toThrow()
  expect(() => bakeLight3D(input, { sunKeys: [] })).toThrow()
})

test('RST-20 a closed sloped ceiling blocks every sky ray at each ceiling vertex', () => {
  const plan = structuredClone(example) as SectorsPlan3D
  plan.openings = []
  plan.reach = []
  plan.sectors[1]!.ceilingSlope2D = [Math.sqrt(1 - 0.75 * 0.75) / 0.75, 0]
  const input = geometry(plan)
  const light = readLightField3D(bakeLight3D(input, { samples: 1 }))
  const { meshes } = readBuiltScene3D(input.shell, { light })
  const ceiling = meshes.filter((mesh) => mesh.owner === input.world.sectors[1]!.ceilingOwner)
  expect(ceiling.length).toBeGreaterThan(0)
  for (const mesh of ceiling) expect(mesh.sky).toEqual(new Uint8Array(mesh.positions.length / 3))
})

test('navigation tags change the cost of a sector and can close the start', () => {
  const plan = structuredClone(example) as SectorsPlan3D
  const start = plan.sectors.find((sector) => sector.id === plan.start)!
  const edges = () => geometry(plan).world.paths.graph.edges.map((edge) => edge.cost)
  const normal = edges()
  start.components = { navigation3D: 3 }
  expect(edges().some((cost, index) => cost > normal[index]!)).toBe(true)
  start.components = { navigation3D: 'blocked' }
  expect(compileSectors3D(plan).ok).toBe(false)
  start.components = { navigation3D: 'walkable' }
  expect(edges()).toEqual(normal)
})
