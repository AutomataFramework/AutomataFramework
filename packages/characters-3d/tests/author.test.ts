import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Result } from '@automataframework/core'
import { bakeModel3D } from '@automataframework/3d/bake'
import { readGlb3D, readSkin3D, readSplats3D, readRig3D, boneNames3D } from '@automataframework/3d/scene'
import { samples } from '../../3d/src/features/bake-sample/sample.ts'
import { authorFigure3D, authorRecord3D, appearance3D } from '../src/author.ts'
import { poses, matrices, skin, centers } from './poses.ts'

function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}
const hash = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
const fingerprints = {
  keeper: 'f3fc9d688d15f5c13a9b7d2df432404869647c247f5d6d2cd92100c62121e632',
  watchman: 'f7ad77ab3d7f73967aa5cedbbb01886c54b968f55ea2b44a628dfefb38605ebb',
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
    const atlas = Buffer.from(mesh.material.texture!.bytes)
    assert.deepEqual([atlas.readUInt32BE(16), atlas.readUInt32BE(20)], [2048, 2048])
    assert.deepEqual(figure.record, {
      format: 1,
      base: recipe.base,
      baseSha256: hash(bytes),
      recipeSha256: hash(JSON.stringify(recipe)),
      vertices: mesh.positions.length / 3,
      triangles: mesh.indices.length / 3,
    })
    for (const name of ['_CLOTH_PARTICLES', '_CLOTH_WEIGHTS', 'WEIGHTS_0', 'JOINTS_0']) {
      const accessor = json.accessors[mesh.attributes[name]!]
      assert.equal(accessor.type, 'VEC4')
      assert.equal(accessor.count, figure.record.vertices)
    }
    const binding = checked(readSkin3D(model, id))
    const primitive = binding.primitives[0]!
    assert.equal(binding.joints.length, 63)
    const raw = model.accessor(mesh.attributes.WEIGHTS_0!)
    for (let i = 0; i < raw.length; i += 4)
      assert.ok(Math.abs(raw.slice(i, i + 4).reduce((a, b) => a + b, 0) - 1) < 1e-6)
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
    const samples3D = baked.splats[0]!.cloth!
    const posed = centers(mesh, primitive, samples3D.triangles)
    let interior = 0
    for (const [index, { corners, shares }] of triangles.entries()) {
      const at = index * 4
      if (samples3D.triangles.slice(at + 1, at + 4).every((value) => value > 0)) interior++
      for (const [input, output] of [
        [primitive, weights.primitives[0]!],
        [primitive.cloth!, samples3D],
      ] as const) {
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
    assert.ok(interior > options.count * 0.99)
    for (const pose of poses.slice(1)) {
      const transforms = matrices({ rig }, pose)
      const vertices = skin({ ...primitive, positions: mesh.positions }, transforms)
      const points = posed(
        Float32Array.from(
          rig.joints.flatMap((_, i) =>
            Array.from({ length: 12 }, (_value, slot) => transforms[i * 16 + (slot % 4) * 4 + Math.floor(slot / 4)]!),
          ),
        ),
      )
      assert.equal(points.length, options.count * 4)
      let maximum = 0
      for (const [index, { corners, shares }] of triangles.entries()) {
        const delta = (axis: 'x' | 'y' | 'z') =>
          points[index * 4 + 'xyz'.indexOf(axis)]! -
          corners.reduce((sum, corner, i) => sum + shares[i]! * vertices[corner]![axis], 0)
        maximum = Math.max(maximum, Math.hypot(delta('x'), delta('y'), delta('z')))
      }
      assert.ok(maximum <= 1 / 65536, pose.join() + ' drift ' + maximum)
    }
  })
}
