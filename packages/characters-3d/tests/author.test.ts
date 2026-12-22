import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Result } from '@automataframework/core'
import { bakeModel3D } from '@automataframework/3d/bake'
import { readGlb3D, readSkin3D, readSplats3D, readRig3D, boneNames3D } from '@automataframework/3d/scene'
import { samples } from '../../3d/src/features/bake-sample/sample.ts'
import { authorFigure3D, authorRecord3D, appearance3D } from '../src/author.ts'
import { poses, matrices, skin } from './poses.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}
const hash = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
type Primitive = { attributes: { POSITION: number } }
const fingerprints = {
  keeper: 'fd8885e923d23bf6aea64e4fc7f1bc062f93883ca11c825897043cb23411775a',
  watchman: 'f744b725d5a5c5669a4e88e8d2e10588b51df153fd3d906aaecc1b717fb14dfe',
}
const layer = (extras: unknown) => (extras as { automataLayer: number }).automataLayer
const count = (parts: { indices: ArrayLike<number> }[]) => parts.reduce((sum, part) => sum + part.indices.length / 3, 0)
/** Triangles with two corners in one place. */
function collapsed({ positions, indices }: { positions: ArrayLike<number>; indices: ArrayLike<number> }) {
  const corner = (i: number) => [0, 1, 2].map((axis) => positions[3 * indices[i]! + axis]!).join()
  return Array.from({ length: indices.length / 3 }, (_, i) => 3 * i).filter(
    (i) => new Set([corner(i), corner(i + 1), corner(i + 2)]).size < 3,
  )
}
for (const [id, fingerprint] of Object.entries(fingerprints)) {
  test('RST-37 and RST-44 ' + id + ' compiles deterministically and follows ten poses', { timeout: 60000 }, () => {
    const path = new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url)
    const recipe = appearance3D(JSON.parse(readFileSync(path, 'utf8')))
    const bytes = readFileSync(new URL('../../base-3d/models/' + recipe.base + '.glb', import.meta.url))
    const figure = checked(authorFigure3D({ id: recipe.base, bytes }, recipe))
    const again = checked(authorFigure3D(recipe.base, recipe))
    assert.equal(hash(again.bytes), fingerprint)
    assert.equal(hash(figure.bytes), fingerprint)
    assert.deepEqual(authorRecord3D(figure.bytes), again.record)
    assert.deepEqual(authorRecord3D(figure), figure.record)
    assert.equal(authorFigure3D({ id: recipe.base, bytes: figure.bytes }, recipe).ok, false)
    const model = checked(readGlb3D(id, figure.bytes))
    const mesh = model.meshes[0]!
    const source = Buffer.from(figure.bytes)
    const json = JSON.parse(source.toString('utf8', 20, 20 + source.readUInt32LE(12)))
    assert.equal(json.asset.generator, undefined)
    assert.equal(json.materials.length, 1)
    assert.equal(json.images.length, 1)
    assert.deepEqual(
      model.meshes.map((part) => part.extras),
      [
        { automataLayer: 0, automataSlot: 'body' },
        ...recipe.outfit.map(({ slot }, index) => ({ automataLayer: index + 1, automataSlot: slot })),
        { automataLayer: 30, automataSlot: 'covered' },
        { automataLayer: 31, automataSlot: 'hair' },
      ],
    )
    assert.equal(json.extras.automataLayerMask, 0x8000003f)
    assert.ok(json.meshes[0].primitives.every((part: { material: number }) => part.material === 0))
    const atlas = Buffer.from(mesh.material.texture!.bytes)
    assert.deepEqual([atlas.readUInt32BE(16), atlas.readUInt32BE(20)], [2048, 2048])
    assert.deepEqual(figure.record, {
      format: 1,
      base: recipe.base,
      baseSha256: hash(bytes),
      recipeSha256: hash(JSON.stringify(recipe)),
      // Seen and covered skin read the same vertices, so they count once.
      vertices: [...new Set(json.meshes[0].primitives.map((part: Primitive) => part.attributes.POSITION))].reduce(
        (sum: number, index) => sum + json.accessors[index as number].count,
        0,
      ),
      triangles: model.meshes.reduce((sum, part) => sum + part.indices.length / 3, 0),
    })
    const shown = model.meshes.filter(({ extras }) => (json.extras.automataLayerMask >>> layer(extras)) & 1)
    assert.ok(count(shown) <= 20000, count(shown) + ' visible triangles')
    assert.ok(count(model.meshes) <= 25200, count(model.meshes) + ' triangles')
    assert.equal(model.meshes.slice(1).flatMap(collapsed).length, 0)
    for (const part of model.meshes)
      for (const name of ['_CLOTH_PARTICLES', '_CLOTH_WEIGHTS', 'WEIGHTS_0', 'JOINTS_0']) {
        const accessor = json.accessors[part.attributes[name]!]
        assert.equal(accessor.type, 'VEC4')
        assert.equal(accessor.count, part.positions.length / 3)
      }
    const binding = checked(readSkin3D(model, id))

    assert.equal(binding.joints.length, 63)
    for (const part of model.meshes) {
      const raw = model.accessor(part.attributes.WEIGHTS_0!)
      for (let i = 0; i < raw.length; i += 4)
        assert.ok(Math.abs(raw.slice(i, i + 4).reduce((a, b) => a + b, 0) - 1) < 1e-6)
    }
    const options = { count: 20000, seed: 1, density: { face: 4, hands: 3 }, names: { names: 'humanoid' as const } }
    const baked = checked(readSplats3D(id, checked(bakeModel3D(id, figure.bytes, options))))
    const weights = checked(readSkin3D(baked, id))
    assert.deepEqual(
      weights.joints.map((j) => j.name),
      binding.joints.map((j) => j.name),
    )
    const rig = checked(readRig3D(model, id, boneNames3D('own')))
    const triangles = [...samples(model, binding, options)]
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
}
