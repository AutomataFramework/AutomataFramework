import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readBuiltScene } from '@automataframework/3d/scene'
import { bake as fingerprint } from '../../../scripts/characterization/bakes.ts'
import {
  coarseBakeProfile,
  prepareCrate,
  prepareGallery,
  prepareInlay,
  prepareStudio,
} from '../../../scripts/environment-examples.ts'
import inlay from '../../examples-3d/coplanar/public/content/inlay.json' with { type: 'json' }
import { preparePlacements } from '../src/asset-place/place.ts'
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
  const visible = resolveCoplanar([winner, partial])[1]!
  expect(visible.points.some(({ z }) => z === -0.001)).toBe(true)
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

test('a collapsed triangle cannot win against a valid wall', () => {
  const wall = face('wall', [point(0, 0), point(2, 0), point(0, 2)])
  const collapsed = face('a', Array(3).fill(point(0.5, 0.5)))
  for (const normal of [point(0, 0), wall.normal]) {
    const spans = [{ ...collapsed, normal }, wall]
    expect(resolveCoplanar(spans)).toEqual(spans)
  }
})

test('adjacent sectors retain both back-to-back walls without shifting a vertex', () => {
  const room = inlay.sectors[0]!
  const other = {
    ...room,
    id: 'other',
    loop2D: [
      [0, -6],
      [7, -6],
      [7, 0],
      [0, 0],
    ],
  }
  const sectors = [room, other]
  const off = compile(false, sectors)
  const on = compile(true, sectors)
  expect(buildSurfaces(on).shell).toEqual(buildSurfaces(off).shell)
})

test('static pieces remove fully covered triangles only when their id wins', () => {
  const wall = face('wall', [point(0, 0), point(2, 0), point(0, 2)])
  const meshes = [new Float32Array([0, 0, 0, 2, 0, 0, 0, 2, 0])]
  expect(resolveCoplanar([wall], [{ id: 'z', meshes }])).toEqual([wall])
  expect(resolveCoplanar([wall], [{ id: 'a', meshes }])).toEqual([])
})

test('only the overlap recedes, preserving wall edges and interpolated UVs across both diagonals', () => {
  const wall = face('wall', [point(0, 0), point(2, 0), point(0, 2), point(2, 0), point(2, 2), point(0, 2)])
  wall.uv = wall.points.flatMap(({ x, y }) => [5 - 2 * y, 3 * x + 1])
  const meshes = [new Float32Array([0.5, 0.5, 0, 1.5, 0.5, 0, 1.5, 1.5, 0, 0.5, 0.5, 0, 1.5, 1.5, 0, 0.5, 1.5, 0])]
  const { points, uv } = resolveCoplanar([wall], [{ id: 'panel', meshes }])[0]!
  expect(points).toEqual(expect.arrayContaining(wall.points))
  expect(uv).toEqual(points.flatMap(({ x, y }) => [5 - 2 * y, 3 * x + 1]))
  let exposed = 0,
    recessed = 0
  for (let index = 0; index < points.length; index += 3) {
    const triangle = points.slice(index, index + 3)
    const a = triangle[0]!,
      b = triangle[1]!,
      c = triangle[2]!
    const area = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2
    expect(area).toBeGreaterThan(0)
    expect(triangle.every(({ z }) => z === a.z)).toBe(true)
    if (a.z === 0) {
      expect(
        (['x', 'y'] as const).some(
          (axis) => triangle.every((p) => p[axis] <= 0.5) || triangle.every((p) => p[axis] >= 1.5),
        ),
      ).toBe(true)
      exposed += area
    } else {
      expect(a.z).toBe(-0.001)
      expect(triangle.every(({ x, y }) => x >= 0.5 && x <= 1.5 && y >= 0.5 && y <= 1.5)).toBe(true)
      recessed += area
    }
  }
  expect(exposed).toBe(3)
  expect(recessed).toBe(1)
})

test('a wall and its neighbour share every cut along their common edge', () => {
  const wall = face('wall', [point(0, 0), point(4, 0), point(4, 4)])
  const side = { ...face('side', [point(4, 4), point(4, 0), point(4, 0, 4)]), normal: point(-1, 0) }
  const panel = face('panel', [point(2, 1), point(3, 1), point(3, 1.5)])
  const [front, next] = resolveCoplanar([wall, side, panel])
  const edge = (surface: typeof wall) =>
    new Set(surface.points.filter(({ x, z }) => x === 4 && z === 0).map(({ y }) => y))
  expect(edge(front!)).toEqual(edge(next!))
  expect(next!.uv).toEqual(next!.points.flatMap(({ x, y }) => [x, y]))
})

function compile(coplanarCull?: boolean, sectors = inlay.sectors) {
  const bake = coplanarCull === undefined ? undefined : { coplanarCull }
  const result = compileSectors(sectorsSchema.parse({ ...inlay, sectors, bake, navigationMesh: true }))
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}

test('false equals omission, and enabling the cull only moves the rendered wall', () => {
  const off = compile(),
    disabled = compile(false),
    on = compile(true)
  const cwd = join(root, 'packages/examples-3d/coplanar')
  const { staticPieces } = preparePlacements(cwd, on)
  const geometry = (plan: typeof on) => ({
    world: buildWorld(plan),
    shell: buildSurfaces(plan, [], staticPieces).shell,
  })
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
  expect(new Set(depths(on, 'room-0'))).toEqual(new Set([0, Math.fround(-0.001)]))
  const moving = { ...on, assets: on.assets.map((item) => ({ ...item, moving: true })) }
  expect(buildSurfaces(on, [], preparePlacements(cwd, moving).staticPieces).shell).toEqual(geometry(off).shell)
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
      else if (name === 'modern') prepareStudio(copyProject(directory, name), name)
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
    const wall = (file: string) => readBuiltScene(expected[file]!).meshes.find((mesh) => mesh.owner === 3)!
    const depth = (file: string) => wall(file).positions.filter((_, index) => index % 3 === 2)
    expect(new Set(depth('inlay/shell.glb'))).toEqual(new Set([0, Math.fround(-0.001)]))
    expect(depth('unculled.glb')).toEqual(new Float32Array(6))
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
