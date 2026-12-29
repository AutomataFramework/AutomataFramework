import { files, shapeBody } from './files.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Result } from '@automataframework/core'
import { bakeModel, leakProblems } from '@automataframework/3d/bake'
import { readGlb, readSkin, readSplats, readRig, boneNames } from '@automataframework/3d/scene'
import { garmentIndex } from '../../3d/src/bake/visibility.ts'
import { samples } from '../../3d/src/bake/sample.ts'
import { authorFigure, authorRecord, appearance, bodyColliders, shapeFace } from '../src/author.ts'
import { poses, matrices, skin } from './poses.ts'
import { checkEnclosure, checkGutters, frontShirt } from './coat.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}
const hash = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
type Primitive = { attributes: { POSITION: number } }
const fingerprints = {
  keeper: '6abce9e55102e867b30f02ca1036d66aa553095ef3e19d44a0de94fe77f43542',
  watchman: 'f77e5fd6e280208cd98595e217506bc55b16ab1f903b66ad4690e3e1c6bb4e9d',
}
/** Fixed since format 2, so a figure made from an older recipe stays valid. */
const recipeHashes = new Map([
  ['keeper', '327882bca986da8578d9ac73a5836b5dad86476c4f9330e19bf44421c392e8f9'],
  ['watchman', 'c48a09d936c146a64ce17ffb8a6ede3fa5550a34541e5bfe3ec4404b20938f27'],
])
const regionHashes = new Map([
  ['keeper', '74105f9e9f8fb30bbc96d524107a0c2b606d248d9f62d0156589f2b8a07c6d9b'],
  ['watchman', '1591fd6bcd51b37f112d0bf0d5d9f40d1ddb4ca6cc241d60fe97b0b0a1faeb63'],
])
const detailedRegions = new Map([
  ['keeper', '26dbd17b92efebc4fedfbe86b87037b76c6a1a16af7b65e823b885f67d357023'],
  ['watchman', '493bdd39901c2b07a892083d7aed37b7fd4bbf0258c0719985a0ee7b59c9bf15'],
])
const layer = (extras: unknown) => (extras as { automataLayer: number }).automataLayer
const count = (parts: { indices: ArrayLike<number> }[]) => parts.reduce((sum, part) => sum + part.indices.length / 3, 0)
/** Triangles with two corners in one place. */
function collapsed({ positions, indices }: { positions: ArrayLike<number>; indices: ArrayLike<number> }) {
  const corner = (i: number) => [0, 1, 2].map((axis) => positions[3 * indices[i]! + axis]!).join()
  return Array.from({ length: indices.length / 3 }, (_, i) => 3 * i).filter(
    (i) => new Set([corner(i), corner(i + 1), corner(i + 2)]).size < 3,
  )
}

async function authored(id: string) {
  const path = new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
  const bytes = readFileSync(new URL('../../base-figures/models/' + recipe.base + '.glb', import.meta.url))
  const figure = checked(await authorFigure({ id: recipe.base, bytes }, recipe, files))
  const model = checked(readGlb(id, figure.bytes))
  const source = Buffer.from(figure.bytes)
  const json = JSON.parse(source.toString('utf8', 20, 20 + source.readUInt32LE(12)))
  const shown = model.meshes.filter(({ extras }) => (json.extras.automataLayerMask >>> layer(extras)) & 1)
  const binding = checked(readSkin(model, id))
  const options = { count: 20000, seed: 1, density: { face: 4, hands: 3 }, names: { names: 'humanoid' as const } }
  const baked = checked(readSplats(id, checked(bakeModel(id, figure.bytes, options))))
  const weights = checked(readSkin(baked, id))
  const triangles = [...samples(model, binding, options)]
  return { recipe, bytes, figure, model, json, shown, binding, options, baked, weights, triangles }
}

for (const [id, fingerprint] of Object.entries(fingerprints)) {
  let cached: ReturnType<typeof authored> | undefined
  const getFigure = () => (cached ??= authored(id))

  const title = 'RST-37 and RST-44 ' + id + ' compiles deterministically and follows ten poses'
  test(title, { timeout: 60000 }, async () => {
    const { recipe, bytes, figure, model, json, shown, binding, options, baked, weights, triangles } = await getFigure()
    const again = checked(await authorFigure(recipe.base, recipe, files))
    assert.deepEqual(again.layerLeaks, figure.layerLeaks)
    assert.ok(figure.layerLeaks.some((leak) => leak.source === 'mesh' && leak.pose !== 'rest'))
    const problems = leakProblems(id + '.json', figure.layerLeaks, { width: 64, height: 128 })
    assert.equal(problems.length, figure.layerLeaks.length)
    assert.equal(problems.filter(({ message }) => message.includes('"legs" shows through "feet"')).length, 0)
    const capsules = bodyColliders(shapeFace(shapeBody(recipe.base, recipe.body), recipe.face))
    assert.deepEqual(json.extras.automataClothColliders, capsules)
    assert.ok(json.extras.automataHairColliders.length > 2)
    assert.deepEqual(
      (baked.source.extras as typeof json.extras).automataHairColliders,
      json.extras.automataHairColliders,
    )
    assert.deepEqual((baked.source.extras as typeof json.extras).automataClothColliders, capsules)
    assert.equal(hash(again.bytes), fingerprint)
    assert.equal(hash(figure.bytes), fingerprint)
    assert.deepEqual(authorRecord(figure.bytes), again.record)
    assert.deepEqual(authorRecord(figure), figure.record)
    assert.equal((await authorFigure({ id: recipe.base, bytes: figure.bytes }, recipe, files)).ok, false)
    const mesh = model.meshes[0]!
    assert.equal(json.asset.generator, undefined)
    assert.equal(json.materials.length, 3)
    assert.equal(json.images.length, 3)
    assert.deepEqual(
      model.meshes.map((part) => part.extras),
      [
        { automataLayer: 0, automataSlot: 'body' },
        ...recipe.outfit.map(({ slot }, index) => ({ automataLayer: index + 1, automataSlot: slot })),
        { automataLayer: 30, automataSlot: 'covered' },
        { automataLayer: 31, automataSlot: 'hair', automataCardLayer: 0 },
        ...[1, 2, 3, 4, 5].map((automataCardLayer) => ({
          automataLayer: 31,
          automataSlot: 'hair',
          automataCardLayer,
          automataAfterFinish: true,
        })),
      ],
    )
    assert.equal(json.extras.automataLayerMask, 0x8000003f)
    assert.deepEqual(
      json.meshes[0].primitives.map((part: { material: number }) => part.material),
      [0, ...recipe.outfit.map(() => 0), 0, 0, 1, 2, 2, 2, 2],
    )
    const atlas = Buffer.from(mesh.material.texture!.bytes)
    assert.deepEqual([atlas.readUInt32BE(16), atlas.readUInt32BE(20)], [2048, 2048])
    assert.deepEqual(figure.record, {
      format: 1,
      base: recipe.base,
      baseSha256: hash(bytes),
      recipeSha256: recipeHashes.get(id),
      // Seen and covered skin read the same vertices, so they count once.
      vertices: [...new Set(json.meshes[0].primitives.map((part: Primitive) => part.attributes.POSITION))].reduce(
        (sum: number, index) => sum + json.accessors[index as number].count,
        0,
      ),
      triangles: model.meshes.reduce((sum, part) => sum + part.indices.length / 3, 0),
    })
    assert.ok(count(shown) <= 20000, count(shown) + ' visible triangles')
    assert.ok(count(model.meshes) <= 25200, count(model.meshes) + ' triangles')
    assert.equal(model.meshes.slice(1).flatMap(collapsed).length, 0)
    for (const part of model.meshes)
      for (const name of ['_CLOTH_PARTICLES', '_CLOTH_WEIGHTS', 'WEIGHTS_0', 'JOINTS_0']) {
        const accessor = json.accessors[part.attributes[name]!]
        assert.equal(accessor.type, 'VEC4')
        assert.equal(accessor.count, part.positions.length / 3)
      }
    for (const part of model.meshes) {
      const accessor = json.accessors[part.attributes['_REGION']!]
      assert.equal(accessor.componentType, 5121)
      assert.equal(accessor.type, 'SCALAR')
      assert.equal(part.regions?.length, part.positions.length / 3)
    }

    assert.equal(binding.joints.length, 63)
    for (const part of model.meshes) {
      const raw = model.accessor(part.attributes.WEIGHTS_0!)
      for (let i = 0; i < raw.length; i += 4)
        assert.ok(Math.abs(raw.slice(i, i + 4).reduce((a, b) => a + b, 0) - 1) < 1e-6)
    }
    checkGutters(model)
    assert.ok(checkEnclosure(model) > 0)
    const rig = checked(readRig(model, id, boneNames('own')))
    for (const pose of poses.slice(1)) {
      const transforms = matrices({ rig }, pose)
      const vertices = model.meshes.map((part, i) =>
        skin({ ...binding.primitives[i]!, positions: part.positions }, transforms),
      )
      const points = skin({ ...weights.primitives[0]!, positions: baked.splats[0]!.positions }, transforms)
      assert.equal(points.length, options.count)
      let maximum = 0
      for (const [index, { part, corners, shares }] of triangles.entries()) {
        const delta = (axis: 'x' | 'y' | 'z') =>
          points[index]![axis] -
          corners.reduce((sum, corner, i) => sum + shares[i]! * vertices[part]![corner]![axis], 0)
        maximum = Math.max(maximum, Math.hypot(delta('x'), delta('y'), delta('z')))
      }
      assert.ok(maximum <= 1 / 65536, pose.join() + ' drift ' + maximum)
    }
  })

  const bakeTitle = 'RST-37 and RST-44 ' + id + ' bakes deterministic 20k and 48k splats without hidden skin'
  test(bakeTitle, { timeout: 60000 }, async () => {
    const { figure, model, shown, binding, options, baked, weights, triangles } = await getFigure()
    const cloud = baked.splats[0]!
    assert.ok(cloud.regions instanceof Uint8Array)
    assert.equal(cloud.regions.length, options.count)
    assert.equal(hash(cloud.regions), regionHashes.get(id))
    assert.deepEqual(new Set(cloud.regions), new Set([0, 1, 2, 3, 4, 5, 8, 9, 10, 17, 18, 19, 20, 21]))
    const attributes = baked.source.meshes[0]!.primitives[0]!.attributes
    const opacity = baked.accessor(attributes['KHR_gaussian_splatting:OPACITY']!)
    assert.equal(opacity.length, options.count)
    assert.ok(opacity.every((alpha) => alpha > 0.5 && alpha < 1))
    assert.deepEqual(new Set(opacity), new Set([Math.fround(0.88)]))
    assert.equal(cloud.opacity.length, options.count)
    assert.deepEqual(new Set(cloud.opacity), new Set([1]))
    const detail = { ...options, count: 48000, interpolateBindings: true, density: { face: 6, hands: 3 } }
    const detailedModel = checked(readSplats(id, checked(bakeModel(id, figure.bytes, detail))))
    const detailed = detailedModel.splats[0]!
    assert.equal(detailed.regions!.length, detailed.positions.length / 3)
    assert.equal(detailed.regions!.length, detail.count)
    const axes = detailed.scales
    for (let i = 0; i < axes.length; i += 3) {
      assert.ok(axes[i + 2]! <= Math.min(axes[i]!, axes[i + 1]!), id + ' inverted normal at ' + i / 3)
    }
    const head = detailed.regions!.filter((region) => [1, 4, 8, 9, 10].includes(region)).length
    assert.ok(head >= (id === 'keeper' ? 6800 : 8000), id + ' head coverage ' + head)
    const minimum = new Map([
      ['coat', 10000],
      ['legs', 9000],
      ['feet', 5000],
      ['strap', 1500],
      ['shirt', 500],
      ['waist', 400],
    ])
    for (const part of shown) {
      const slot = (part.extras as { automataSlot: string }).automataSlot
      if (!minimum.has(slot)) continue
      const coverage = detailed.regions!.filter((region) => region === part.regions![0]).length
      assert.ok(coverage >= minimum.get(slot)!, id + ' ' + slot + ' coverage ' + coverage)
    }
    const glints = [...detailed.regions!.keys()].filter(
      (i) => detailed.regions![i] === 8 && Math.abs(detailed.scales[3 * i]! - 0.00195) < 1e-7,
    )
    assert.equal(glints.length, 2)
    assert.equal(new Set(glints.map((i) => Math.sign(detailed.positions[i * 3]!))).size, 2)
    const coveredByGarment = garmentIndex(model)
    const underShirt = frontShirt(model)
    const detailedSkin = checked(readSkin(detailedModel, id))
    let visibleSkin = 0
    for (const [index, region] of detailed.regions!.entries()) {
      if (region >= 16 || region === 5) continue
      visibleSkin++
      const [x, y, z, w] = Array.from(detailed.rotations.slice(index * 4, index * 4 + 4)) as [
        number,
        number,
        number,
        number,
      ]
      const normal = { x: 2 * (x * z + w * y), y: 2 * (y * z - w * x), z: 1 - 2 * (x * x + y * y) }
      const at = index * 3
      const centre = { x: detailed.positions[at]!, y: detailed.positions[at + 1]!, z: detailed.positions[at + 2]! }
      const joint = detailedSkin.joints[detailedSkin.primitives[0]!.joints[4 * index]!]!.name
      const cuff = region === 0 && /arm_|hand/.test(joint)
      if (region === 0 && !cuff)
        assert.ok(!underShirt(centre, normal), id + ' ' + joint + ' under front shirt at ' + index)
      assert.ok(
        !coveredByGarment(centre, normal, region, cuff ? 'cuff' : 'contact'),
        id + ' skin under clothing at ' + index,
      )
    }
    assert.ok(visibleSkin > 0)
    assert.equal(hash(detailed.regions!), detailedRegions.get(id))
    const face = detailed.regions!.indexOf(8)
    const garment = detailed.regions!.indexOf(17)
    assert.ok(face >= 0 && garment >= 0)
    assert.ok(detailed.scales[3 * face]! < detailed.scales[3 * garment]!)
    assert.ok(detailed.scales[3 * face]! < cloud.scales[3 * cloud.regions.indexOf(8)]!)
    assert.deepEqual(
      weights.joints.map((j) => j.name),
      binding.joints.map((j) => j.name),
    )
    assert.equal(triangles.length, options.count)
    // Hidden skin carries cloth attributes too, and must still stay out of the bake.
    assert.ok(triangles.every(({ part }) => shown.includes(model.meshes[part]!)))
    const samples3D = baked.splats[0]!.cloth!
    for (const [index, { part, corners, shares }] of triangles.entries()) {
      const primitive = binding.primitives[part]!
      const at = index * 4
      for (const [input, output] of [
        [primitive, weights.primitives[0]!],
        [primitive.cloth, samples3D],
      ] as const) {
        if (!input) {
          assert.ok(output.weights.slice(at, at + 4).every((value) => value === 0))
          continue
        }
        const sums = new Map<number, number>()
        corners.forEach((corner, i) => {
          for (let slot = corner * 4; slot < corner * 4 + 4; slot++) {
            const joint = input.joints[slot]!
            const value = shares[i]! * input.weights[slot]!
            if (value) sums.set(joint, (sums.get(joint) ?? 0) + value)
          }
        })
        const top = [...sums].toSorted(([a, x], [b, y]) => y - x || a - b).slice(0, 4)
        const total = top.reduce((sum, [, value]) => sum + value, 0)
        for (let slot = 0; slot < 4; slot++) {
          const pair = top[slot]
          if (pair) assert.equal(output.joints[at + slot], pair[0])
          assert.ok(Math.abs(output.weights[at + slot]! - (pair ? pair[1] / total : 0)) < 1e-6)
        }
      }
    }
  })
}
