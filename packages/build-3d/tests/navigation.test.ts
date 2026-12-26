import { afterEach, expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bakeDigest3D } from '@automataframework/3d/bake'
import tower from '../../../docs/examples/navigation3D.json' with { type: 'json' }
import yard from '../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  buildEnvironment3D,
  checkBuiltEnvironment3D,
  checkSectors3D,
  coarseBakeProfile3D,
  navigationPath3D,
} from '../src/index.ts'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function environment(id: string) {
  const cwd = mkdtempSync(join(tmpdir(), 'navigation-'))
  roots.push(cwd)
  const content = [{ kind: 'sectors3D', id, path: 'plan.json' }]
  mkdirSync(join(cwd, 'public'))
  writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify({ content }))
  const directory = join(cwd, 'public/built', id)
  const read = (name: string) => readFileSync(join(directory, name))
  const inspect = () => checkBuiltEnvironment3D(cwd, content, coarseBakeProfile3D)
  function build(plan: unknown) {
    writeFileSync(join(cwd, 'public/plan.json'), JSON.stringify(plan))
    expect(buildEnvironment3D(cwd, id, coarseBakeProfile3D)).toEqual({ ok: true, value: [id] })
    expect(inspect()).toEqual([])
  }
  return { directory, read, inspect, build }
}

test('a baked ladder stays separate from complete and partial routes on two floors', () => {
  const { build, inspect, directory, read } = environment(tower.id)
  build(tower)
  const world = JSON.parse(read('world.json').toString())
  expect(world.navigationLinks3D).toEqual([tower.sectors[0]!.components!.navigationLink3D])
  const mesh = JSON.parse(read('navigation-mesh.json').toString())
  const route = navigationPath3D(mesh, [2, 0, 1], [2, 2.5, 11])
  expect(route.status).toBe('complete')
  expect(route.points3D.at(-1)![1]).toBeCloseTo(2.5, 0)
  const partial = navigationPath3D(mesh, [2, 0, 1], [6, 5, 4])
  expect(partial.status).toBe('partial')
  expect(partial.points3D.length).toBeGreaterThan(0)
  expect(partial.points3D.at(-1)![1]).toBeLessThan(4)
  expect(navigationPath3D(mesh, [2, 0, 1], [100, 0, 100]).status).toBe('failed')
  rmSync(join(directory, 'navigation-mesh.json'))
  expect(inspect()[0]?.message).toContain('navigation-mesh.json is missing')
  build(tower)
  expect(JSON.parse(read('navigation-mesh.json').toString())).toEqual(mesh)
})

test('the original yard bytes survive opting into a mesh and back out', () => {
  const { build, directory, read } = environment(yard.id)
  build(yard)
  const files = readdirSync(directory).toSorted()
  const original = files.map((name) => bakeDigest3D(read(name)))
  expect(files).toEqual(['colliders.json', 'light.bin', 'manifest.json', 'shell.glb', 'world.json'])
  // The pre-link manifest covers every original output and the source path.
  expect(bakeDigest3D(read('manifest.json'))).toBe('c0b1a1acbbe434fa15f5382dbccd5b73c9a7aff3663b48feae9d76bb4b08c0d1')
  build({ ...yard, navigationMesh: true })
  for (const [index, name] of files.entries())
    if (name !== 'manifest.json') expect(bakeDigest3D(read(name)), name).toBe(original[index]!)
  build(yard)
  expect(readdirSync(directory).toSorted()).toEqual(files)
  expect(files.map((name) => bakeDigest3D(read(name)))).toEqual(original)
})

test('an unbroken wall separates adjacent walkable floors', () => {
  const { build, read } = environment(yard.id)
  build({ ...yard, navigationMesh: true, reach: [], openings: [] })
  const mesh = JSON.parse(read('navigation-mesh.json').toString())
  expect(navigationPath3D(mesh, [2, 0, 2], [2, 0, 8]).status).toBe('partial')
})

function check(components: unknown) {
  const sectors = yard.sectors.map((sector, index) => (index ? sector : { ...sector, components }))
  return checkSectors3D(JSON.stringify({ ...yard, sectors }, null, 2), {
    kind: 'sectors3D',
    id: 'yard',
    path: 'yard.json',
  })
}

test('links measure both ends against finite walkable triangles and accept half a metre', () => {
  const link = { from3D: [1, 0.5, 2], to3D: [-0.5, 0, 2], type: 'jump', cost: 2 }
  expect(check({ navigationLink3D: link }).ok).toBe(true)
  const result = check({ navigationLink3D: { ...link, from3D: [1, 2.375, 2], to3D: [-3, 4, 2] } })
  if (result.ok) throw Error('Accepted a link in the air')
  expect(result.problems.map((problem) => problem.message)).toEqual([
    'yard from3D is 2.375 metres from walkable ground.',
    'yard to3D is 5 metres from walkable ground.',
  ])
  expect(result.problems[0]!.line).toBeLessThan(result.problems[1]!.line)
  const same = check({ navigationLink3D: { ...link, to3D: link.from3D } })
  if (same.ok) throw Error('Accepted a link to itself')
  expect(same.problems[0]?.message).toContain('itself')
  for (const radius of [0, -1]) expect(check({ navigationObstacle3D: { radius } }).ok).toBe(false)
})
