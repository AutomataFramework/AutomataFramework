import { mip3D } from '../../3d/src/draw/mips.ts'
import { readGlb } from '@automataframework/3d/scene'
import { findLayerLeaks, readRgba } from '@automataframework/3d/bake'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cardBytes, hatRecipe } from './hair-replay.ts'
import { files, shapeBody } from './files.ts'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross, dot, length3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { automataBase } from '@automataframework/base-figures'
import { harbour } from '../fixtures/harbour.ts'
import { suppliedBytes } from './figure-input.ts'
import { assertClear, assertFolds } from './hair-contact.ts'
import { garmentSupports } from '../src/garment-contact/worn.ts'
import { fitOutfit3D, outfitLayers3D } from '../src/outfit/outfit.ts'
import { fitting3D } from '../src/garment-drape/fitting.ts'
import { fitHair3D } from '../src/hair/hair-build.ts'
import { figureFile } from '../src/figure-file/write.ts'
import {
  appearance,
  authorFigure,
  buildHair,
  defaultTemplate,
  defaultAppearance,
  shapeBody as shapePrepared,
} from '../src/author.ts'
import { hairline3D, scalp3D } from '../src/hair/scalp.ts'
import { hairTone3D, scalpBand } from '../src/hair/texture.ts'
import { lashes3D } from '../src/hair-cards/lashes.ts'
import { intersections } from './intersections.ts'
import { matrices, poses } from './poses.ts'

type Mesh = { positions: ArrayLike<number>; indices: ArrayLike<number> }
const vertex = ({ positions }: Mesh, i: number) => ({
  x: positions[3 * i]!,
  y: positions[3 * i + 1]!,
  z: positions[3 * i + 2]!,
})
/** Depths of a mesh along parallel sightlines, by the nearest surface to the viewer. */
function view(mesh: Mesh, right: Vector3D, forward: Vector3D, step: number, keep: (point: Vector3D) => boolean) {
  const depths = new Map<string, number>()
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const corners = [0, 1, 2].map((k) => vertex(mesh, mesh.indices[i + k]!))
    if (!corners.every(keep)) continue
    const [a, b, c] = corners.map((point) => ({ x: dot(point, right), y: point.y, z: dot(point, forward) })) as [
      Vector3D,
      Vector3D,
      Vector3D,
    ]
    const normal = cross(subtract3D(b, a), subtract3D(c, a))
    if (!normal.z) continue
    const [xs, ys] = [[a.x, b.x, c.x] as const, [a.y, b.y, c.y] as const]
    for (let x = Math.ceil(Math.min(...xs) / step); x * step <= Math.max(...xs); x++)
      for (let y = Math.ceil(Math.min(...ys) / step); y * step <= Math.max(...ys); y++) {
        const point = { x: x * step, y: y * step }
        const side = (from: Vector3D, to: Vector3D) =>
          ((to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)) * Math.sign(normal.z)
        if (side(a, b) < 0 || side(b, c) < 0 || side(c, a) < 0) continue
        const z = a.z - (normal.x * (point.x - a.x) + normal.y * (point.y - a.y)) / normal.z
        const key = x + ',' + y
        depths.set(key, Math.max(depths.get(key) ?? -Infinity, z))
      }
  }
  return depths
}

for (const id of ['keeper', 'watchman']) {
  const path = new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
  const body = shapeBody(recipe.base, recipe.body)
  const hair = buildHair(body, recipe.hair)
  const scalp = scalp3D(body)
  test(id + ' keeps every authored lock in the solid layer and the wisps in build order', () => {
    const [solid, outer] = hair.layers
    assert.deepEqual(
      hair.layers.map((part) => [part.layer, part.afterFinish]),
      [
        [0, false],
        [1, true],
      ],
    )
    assert.deepEqual([...solid!.indices, ...outer!.indices], hair.indices)
    assert.ok(Math.max(...solid!.indices) < Math.min(...outer!.indices))
    const locks = 16 + 2 * recipe.hair.locks + (recipe.hair.pieces?.length ?? 0)
    assert.equal(Math.min(...outer!.indices), hair.rigid.length + locks * 36)
    assert.equal(hair.pins.length, locks * 3)
    assert.equal(outer!.indices.length, 10 * 8 * 3)
    assert.ok(outer!.indices.every((i) => hair.coordinates[2 * i]! >= 0.8 && hair.coordinates[2 * i]! < 0.9))
  })
  test(id + ' lash roots meet the painted eyelid margins', () => {
    const reference = { ...body, positions: body.faceFrame.reference }
    const centres: number[] = []
    const { nose, eye } = body.landmarks
    lashes3D(
      reference,
      (point, _normal, u, row) => {
        if (row === 0 && u === 0.5) centres.push(1000 * point.y - nose - eye)
      },
      () => {},
    )
    const [upper, lower] = id === 'keeper' ? [17, -2.5] : [15, -6.5]
    assert.equal(centres.length, 4)
    for (const [i, height] of centres.entries())
      assert.ok(Math.abs(height - (i % 2 ? lower : upper)) < 1, String(height))
  })
  test('RST-143 ' + id + ' hair leaves no bare scalp from any side', () => {
    for (const degrees of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const angle = (degrees * Math.PI) / 180
      const forward = { x: Math.sin(angle), y: 0, z: Math.cos(angle) },
        right = { x: Math.cos(angle), y: 0, z: -Math.sin(angle) }
      const step = 0.002
      const above = ({ y }: Vector3D) => y > scalp.center.y - scalp.radius
      const skin = view(body, right, forward, step, above),
        cover = view({ ...hair, indices: hair.layers[0]!.indices }, right, forward, step, above)
      const bare: string[] = []
      let scalpPixels = 0
      for (const [key, depth] of skin) {
        const [x, y] = key.split(',').map((value) => Number(value) * step) as [number, number]
        const point = subtract3D(
          { x: right.x * x + forward.x * depth, y, z: right.z * x + forward.z * depth },
          scalp.center,
        )
        const rise = Math.atan2(point.y, Math.hypot(point.x, point.z))
        if (rise < hairline3D(Math.atan2(point.x, point.z)) + 0.08) continue
        scalpPixels++
        if ((cover.get(key) ?? -Infinity) < depth) bare.push(key)
      }
      assert.ok(scalpPixels > 500, String(scalpPixels))
      assert.deepEqual(bare, [], id + ' at ' + degrees)
    }
  })
  test('RST-143 ' + id + ' hair stays out of the skull, neck and shoulders', () => {
    const transforms = matrices(body, poses[0]!)
    const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
    // Only the rim of the cap meets the skin.
    const cards = Array.from({ length: hair.positions.length / 3 }, (_, i) => i).slice(hair.rigid.length)
    assert.ok(cards.length > 1500)
    const inside = cards.filter((i) => {
      const { x, y, z } = vertex(hair, i)
      return rays.reduce((votes, ray) => votes + ray(x, y, z), 0) > 3
    })
    assert.deepEqual(inside, [])
  })
  test('RST-143 ' + id + ' cards fold along their spine and carry unit normals', () => {
    const start = hair.rigid.length
    let folds = 0
    for (let row = start; row < hair.positions.length / 3; row += 3) {
      const [left, middle, end] = [row, row + 1, row + 2].map((i) => vertex(hair, i)) as [Vector3D, Vector3D, Vector3D]
      const chord = { x: (left.x + end.x) / 2, y: (left.y + end.y) / 2, z: (left.z + end.z) / 2 }
      if (dot(subtract3D(middle, chord), subtract3D(middle, scalp.center)) > 0) folds++
      const normal = hair.normals.slice(3 * row, 3 * row + 3)
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-5)
    }
    assert.ok(folds / ((hair.positions.length / 3 - start) / 3) > 0.95, String(folds))
  })
}

const styleRecipe = (id: string) =>
  appearance(JSON.parse(readFileSync(new URL('./fixtures/author/' + id + '.json', import.meta.url), 'utf8')))
const keeper = styleRecipe('keeper')
const watchman = styleRecipe('watchman')

test('Keeper tucks a lock starting on the crown axis under the hat in every check pose', { timeout: 60000 }, () => {
  const style = styleRecipe('keeper').hair
  style.pieces = [
    {
      id: 'crown',
      width: 0.1,
      guide: [
        [0, -0.06, 0],
        [0.2, -0.06, 0],
        [0.4, -0.06, 0],
        [0.6, -0.06, 0],
      ],
    },
  ]
  const body = shapeBody(keeper.base, keeper.body)
  const fitting = fitting3D(body)
  const outfit = hatRecipe()
  const { layers } = fitOutfit3D(fitting, outfit)
  const supports = garmentSupports(body, layers, outfit)
  const hair = fitHair3D(body, style, fitting.figure(), false, supports)
  assertClear(body, hair, layers[0]!, outfit[0]!.thickness)
})

for (const coat of [false, true])
  test('Keeper keeps her hair below the brim' + (coat ? ' and clears the high collar' : ''), { timeout: 60000 }, () => {
    const body = shapeBody(keeper.base, keeper.body)
    const { center } = scalp3D(body)
    const fitting = fitting3D(body)
    const outfit = [...keeper.outfit.filter((item) => coat && item.slot === 'coat'), ...hatRecipe()]
    const { layers } = fitOutfit3D(fitting, outfit)
    const supports = garmentSupports(body, layers, outfit)
    const hair = fitHair3D(body, keeper.hair, fitting.figure(), false, supports)
    const below = (first: number, end: number, depth: number) =>
      Array.from({ length: end - first }, (_, i) => vertex(hair, first + i))
        .filter(({ y }) => y < supports.hat!.brimY - depth)
        .map((point) => subtract3D(point, center))
    const cap = below(0, hair.rigid.length, 0.01)
    const locks = below(hair.rigid.length, hair.solidVertices, 0.04)
    for (const side of [-1, 1]) {
      assert.ok(cap.filter(({ x, z }) => side * x > Math.abs(z)).length >= 10, 'temple')
      assert.ok(locks.filter(({ x, z }) => side * x > Math.abs(z)).length >= 40, 'side locks')
    }
    assert.ok(cap.filter(({ x, z }) => -z > Math.abs(x)).length >= 40, 'nape')
    assert.ok(locks.filter(({ x, z }) => -z > Math.abs(x)).length >= 100, 'back locks')
    assert.ok(locks.filter(({ x, z }) => z > Math.abs(x)).length >= 3, 'fringe')
    assertClear(body, hair, layers.at(-1)!, outfit.at(-1)!.thickness)
    if (coat) {
      assert.ok(supports.collars.length > 0)
      const mesh = layers[0]!
      const collar = mesh.patches.findIndex(({ name }) => name === 'collar')
      assert.ok(collar >= 0)
      const first = mesh.patches.slice(0, collar).reduce((sum, { nu, nv }) => sum + nu * nv, 0)
      const { nu, nv } = mesh.patches[collar]!
      const vertices = new Set(Array.from({ length: nu * nv }, (_, i) => first + i))
      const refined = mesh.patches.reduce((sum, patch) => sum + patch.nu * patch.nv, 0)
      for (const [i, [a, b]] of mesh.extraUVs.entries())
        if (vertices.has(a) && vertices.has(b)) vertices.add(refined + i)
      const indices: number[] = []
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const triangle = mesh.indices.slice(i, i + 3)
        if (triangle.every((vertex) => vertices.has(vertex))) indices.push(...triangle)
      }
      assertClear(body, hair, { ...mesh, indices })
    }
  })

const { third, body: customBytes } = harbour()
const bases = [
  ...automataBase.map(({ id, asset }) => ({ id, template: defaultTemplate(id), bytes: suppliedBytes[asset.path]! })),
  { id: third.id, template: third, bytes: customBytes },
]
for (const [base, at, ease] of [
  [bases[1]!, 0.75, 0.01],
  [bases[0]!, 0.2, 0.01],
  [bases[1]!, 0.2, 0.018],
] as const)
  test(base.id + ' hair clears a fitted hat starting at ' + at, { timeout: 60000 }, () => {
    const recipe = defaultAppearance(base.template)
    recipe.outfit = hatRecipe()
    const brim = recipe.outfit[0]!.panels[0]!.along[0]!
    brim.at = at
    brim.ease = ease
    const body = shapePrepared(base, recipe.body)
    const fitting = fitting3D(body)
    const garment = fitOutfit3D(fitting, recipe.outfit)
    const supports = garmentSupports(body, garment.layers, recipe.outfit)
    const hair = fitHair3D(body, recipe.hair, fitting.figure(), false, supports)
    const end = hair.positions.length / 3
    assert.ok(hair.rigid.length > 0)
    assertFolds(hair, scalp3D(body).center, hair.rigid.length, end)
    assert.ok(hair.positions.some((value, i) => i % 3 === 1 && value < supports.hat!.brimY))
    assertClear(body, hair, garment.layers[0]!)
  })

for (const base of bases)
  test(base.id + ' keeps long and short hair clear of the hat in every check pose', { timeout: 60000 }, () => {
    const recipe = defaultAppearance(base.template)
    recipe.outfit = hatRecipe()
    const body = shapePrepared(base, recipe.body)
    const scalp = scalp3D(body)
    const fitting = fitting3D(body)
    const garment = fitOutfit3D(fitting, recipe.outfit)
    const supports = garmentSupports(body, garment.layers, recipe.outfit)
    const hat = garment.layers[0]!
    // Refined vertices inherit their row from both endpoints of the split edge.
    const { nu, nv } = hat.patches[0]!
    const rows = Array.from({ length: nu * nv }, (_, i) => Math.floor(i / nu))
    for (const [a, b] of hat.extraUVs) rows.push((rows[a]! + rows[b]!) / 2)
    const brimY = Math.max(...rows.map((row, i) => (row === 0 ? vertex(hat, i).y : -Infinity)))
    assert.equal(supports.hat?.brimY, brimY)
    for (const change of [{ worn: false }, { layer: 0 }]) {
      const ignored = garmentSupports(
        body,
        garment.layers,
        recipe.outfit.map((item) => ({ ...item, ...change })),
      )
      assert.equal(ignored.hat, undefined)
    }
    for (const style of [recipe.hair, watchman.hair, keeper.hair]) {
      const loose = fitHair3D(body, style, fitting.figure())
      const hair = fitHair3D(body, style, fitting.figure(), true, supports)
      const cards = hair.layers.slice(0, 2).flatMap((layer) => layer.indices)
      const end = Math.max(...cards) + 1
      assertClear(body, { ...hair, indices: cards }, hat, recipe.outfit[0]!.thickness)
      assertFolds({ ...hair, indices: cards }, scalp.center, hair.pins[0]!, end)
      assert.ok(hair.coordinates.every((value) => value >= 0 && value <= 1))
      let tips = 0
      for (let i = 0; i < end; i++) {
        const point = vertex(hair, i)
        const delta = subtract3D(point, scalp.center)
        assert.ok(length3D(delta) >= scalp.bulk(normalize3D(delta)))
        if (i >= hair.pins[0]! && point.y < brimY - 0.01) tips++
      }
      assert.ok(tips > 0)
      const lashes = (mesh: typeof hair) =>
        mesh.layers
          .slice(2)
          .map((layer) =>
            layer.indices.map((i) => [
              vertex(mesh, i),
              mesh.normals.slice(3 * i, 3 * i + 3),
              mesh.coordinates.slice(2 * i, 2 * i + 2),
            ]),
          )
      assert.equal(hair.layers.length, 6)
      assert.deepEqual(lashes(hair), lashes(loose))
      const layers = outfitLayers3D(body, garment, hair, recipe.outfit, { body: [], garment: [], hair: [], cards: [] })
      assert.equal(layers.parts.at(-1)!.extras.automataLayer, 31)
      assert.deepEqual(findLayerLeaks(figureFile(body, layers), undefined, { width: 'auto' }), [])
    }
  })

const mean = (v: number, part: 0 | 1 | 2) =>
  Array.from({ length: 200 }, (_, i) => hairTone3D(0.26 + (0.7 * i) / 200, v * scalpBand)[part]).reduce(
    (a, b) => a + b,
  ) / 200
test('RST-143 strands darken at the root, vary across a tuft and fade into the skin at the hairline', () => {
  assert.ok(mean(0, 1) < 0.9 * mean(0.3, 1))
  assert.ok(mean(0.42, 0) > 1.3 * mean(0.15, 0))
  const row = Array.from({ length: 128 }, (_, i) => hairTone3D(0.25 + i / 1024, 0.4)[1])
  assert.ok(Math.max(...row) - Math.min(...row) > 0.2)
  assert.equal(mean(1.01, 2), 0)
  assert.ok(mean(1 / scalpBand, 2) > 0.6)
})

const digest = () => createHash('sha256').update(cardBytes()).digest('hex')
test('Node and Bun replay the same hair and four lid strips in the same order', { timeout: 60000 }, () => {
  const first = digest()
  assert.equal(digest(), first)
  const file = new URL('./hair-replay.ts', import.meta.url).href
  const script = "import {cardBytes} from '" + file + "'; process.stdout.write(cardBytes())"
  const bytes = execFileSync('node', ['--input-type=module', '-e', script])
  assert.equal(createHash('sha256').update(bytes).digest('hex'), first)
})

test('authored wisps and lashes stay dark and feathered down to the last mip', { timeout: 30000 }, async () => {
  const path = new URL('./fixtures/author/keeper.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
  const figure = await authorFigure(recipe.base, recipe, files)
  assert.ok(figure.ok)
  const model = readGlb(recipe.id, figure.value.bytes)
  assert.ok(model.ok)
  const hair = model.value.meshes.slice(-6)
  assert.deepEqual(
    hair.map(({ material }) => material.texture!.index),
    [0, 1, 2, 2, 2, 2],
  )
  const [solid, wisp, lash] = hair
  const { TEXCOORD_0: atlas, ...geometry } = solid!.attributes
  for (const part of hair.slice(1)) {
    const { TEXCOORD_0: uv, ...shared } = part.attributes
    assert.deepEqual(shared, geometry)
    assert.notEqual(uv, atlas)
    assert.equal(uv, wisp!.attributes.TEXCOORD_0)
    assert.ok(part.coordinates.every((value) => value >= 0 && value <= 1))
  }
  for (const [part, shade] of [
    [wisp!, 0.62],
    [lash!, 0.35],
  ] as const) {
    const texture = part.material.texture!
    assert.deepEqual([texture.wrapS, texture.wrapT], [33071, 33071])
    const { width, height, pixels } = readRgba(texture.bytes)
    assert.deepEqual([width, height, texture.bytes[25]], [64, 64, 6])
    const rgb = [1, 3, 5].map((start) => Math.round(parseInt(recipe.hair.base.slice(start, start + 2), 16) * shade))
    const alpha = pixels.filter((_, i) => i % 4 === 3)
    const peak = Math.max(...alpha)
    const at = (x: number, y: number) => alpha[y * width + x]!
    assert.equal(at(0, 24), 0)
    assert.equal(at(63, 24), 0)
    assert.equal(at(32, 63), 0)
    if (part === wisp) {
      assert.equal(at(32, 0), 0)
      assert.ok(at(32, 24) > 0)
    } else assert.ok(at(32, 0) > 128)
    assert.ok(peak > 0 && peak < 255)
    assert.equal(Math.min(...alpha), 0)
    assert.ok(new Set(alpha).size > 16)
    let mip = { width, height, bytes: new Uint8Array(pixels) }
    for (;;) {
      for (let i = 0; i < mip.bytes.length; i += 4) {
        assert.deepEqual([...mip.bytes.subarray(i, i + 3)], rgb)
        assert.ok(mip.bytes[i + 3]! <= peak)
      }
      if (mip.width === 1) break
      mip = mip3D(mip)
    }
  }
})
