import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readBuiltScene } from '@automataframework/3d/scene'
import { bake as fingerprint } from '../../../scripts/characterization/bakes.ts'
import { coarseBakeProfile, prepareCrate, prepareGallery, prepareInlay } from '../../../scripts/environment-examples.ts'
import inlay from '../../examples-3d/coplanar/public/content/inlay.json' with { type: 'json' }
import { resolveCoplanar } from '../src/coplanar/resolve.ts'
import { bakeNavigationMesh3D } from '../src/navigation/mesh.ts'
import {
  buildColliders,
  buildEnvironment,
  buildSurfaces,
  buildWorld,
  compileSectors,
  lightHash,
  sectorsSchema,
} from '../src/index.ts'

const root = resolve(import.meta.dirname, '../../..')
const point = (x: number, y: number, z = 0) => ({ x, y, z })
function face(id: string, points: ReturnType<typeof point>[]) {
  return { id, points, normal: point(0, 0, 1), uv: points.flatMap(({ x, y }) => [x, y]) }
}

test('the lower id wins in either order, including coverage across a diagonal', () => {
  const a = point(0, 0),
    b = point(2, 0),
    c = point(2, 2),
    d = point(0, 2)
  const winner = face('A', [a, b, c, a, c, d])
  const hidden = face('a', [a, b, d])
  const partial = face('z', [point(1, 1), point(3, 1), point(1, 3)])
  const loser = face('z', [...hidden.points, ...partial.points])
  const visible = { ...partial, points: partial.points.map(({ x, y }) => point(x, y, -0.001)) }
  expect(resolveCoplanar([hidden, winner])).toEqual([winner])
  expect(resolveCoplanar([winner, loser])).toEqual([winner, visible])
  expect(resolveCoplanar([loser, winner])).toEqual([visible, winner])
  expect(a.z).toBe(0)
})

test('shared edges, other planes and triangles of one piece stay put', () => {
  const a = face('a', [point(0, 0), point(1, 0), point(0, 1)])
  const adjacent = face('b', [point(1, 0), point(1, 1), point(0, 1)])
  const behind = face(
    'c',
    a.points.map(({ x, y }) => point(x, y, -0.0001)),
  )
  const spans = [a, adjacent, behind, a]
  expect(resolveCoplanar(spans)).toEqual(spans)
})

function compile(coplanarCull?: boolean) {
  const bake = coplanarCull === undefined ? undefined : { coplanarCull }
  const result = compileSectors(sectorsSchema.parse({ ...inlay, bake, navigationMesh: true }))
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}

test('false equals omission, and enabling the cull only moves the rendered wall', () => {
  const off = compile(),
    disabled = compile(false),
    on = compile(true)
  const geometry = (plan: typeof on) => ({ world: buildWorld(plan), shell: buildSurfaces(plan).shell })
  expect(disabled).toEqual(off)
  expect(geometry(disabled).shell).toEqual(geometry(off).shell)
  expect(lightHash(geometry(disabled))).toEqual(lightHash(geometry(off)))
  expect(on.revision).not.toBe(off.revision)
  expect(buildColliders(on).bodies).toEqual(buildColliders(off).bodies)
  expect(bakeNavigationMesh3D(on)).toEqual(bakeNavigationMesh3D(off))
  function depths(plan: typeof on, name: string) {
    const { shell, world } = geometry(plan)
    return readBuiltScene(shell)
      .meshes.find((mesh) => mesh.owner === world.owners[name])!
      .positions.filter((_, i) => i % 3 === 2)
  }
  expect(depths(off, 'room-0')).toEqual(new Float32Array(6))
  expect(depths(on, 'room-0')).toEqual(new Float32Array(6).fill(-0.001))
  expect(depths(on, 'brass-2')).toEqual(depths(off, 'brass-2'))
})

function copyProject(directory: string, name: string) {
  const source = name === 'starter-3d' ? 'create-automata/template-3d' : 'examples-3d/' + name
  const cwd = join(directory, name)
  cpSync(join(root, 'packages', source, 'public'), join(cwd, 'public'), {
    recursive: true,
    filter: (path) => !path.endsWith('built'),
  })
  return cwd
}

function files(cwd: string) {
  const folder = join(cwd, 'public/built')
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name)
      return [path.slice(folder.length + 1).replaceAll('\\', '/'), readFileSync(path)] as const
    })
}

test('absent means equal bytes for every existing example environment', () => {
  const directory = mkdtempSync(join(tmpdir(), 'coplanar-baseline-'))
  try {
    const baseline = (name: string) =>
      JSON.parse(readFileSync(join(root, 'tests/characterization/' + name + '.snap'), 'utf8'))
    const digests = baseline('digests'),
      stamps = baseline('stamps')
    const lights = Object.keys(digests).filter((path) => path.endsWith('/light.bin') && !path.startsWith('coplanar/'))
    expect(lights.length).toBeGreaterThanOrEqual(14)
    for (const path of lights) {
      const name = path.split('/')[0]!
      const cwd = join(directory, name)
      if (name === 'props') prepareCrate(cwd)
      else {
        copyProject(directory, name)
        const result =
          name === 'tinted-glass' ? prepareGallery(cwd) : buildEnvironment(cwd, undefined, coarseBakeProfile)
        expect(result.ok, name).toBe(true)
      }
      const prefix = path.slice(0, -'light.bin'.length)
      const actual = files(cwd).map(([file, bytes]) => {
        const key = name + '/built/' + file
        expect(fingerprint(key, bytes), key).toEqual({ digest: digests[key], stamps: stamps[key] ?? {} })
        return key
      })
      expect(actual.toSorted()).toEqual(
        Object.keys(digests)
          .filter((key) => key.startsWith(prefix))
          .toSorted(),
      )
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 120000)

test('Node and Bun bake identical coplanar shells, lighting and metadata', () => {
  const directory = mkdtempSync(join(tmpdir(), 'coplanar-engines-'))
  try {
    const cwd = copyProject(directory, 'coplanar')
    prepareInlay(cwd)
    const expected = Object.fromEntries(files(cwd))
    rmSync(join(cwd, 'public/built'), { recursive: true })
    execFileSync(
      'node',
      [
        '--input-type=module',
        '-e',
        "import { prepareInlay } from './scripts/environment-examples.ts'; prepareInlay(process.argv[1])",
        cwd,
      ],
      { cwd: root },
    )
    expect(Object.fromEntries(files(cwd))).toEqual(expected)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)
