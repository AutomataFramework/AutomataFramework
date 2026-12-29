import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bakeDigest, digestValues, checkPoses } from '@automataframework/3d/bake'
import { appearance } from '../src/author.ts'
import { clearanceKey } from '../src/garment-clearance/clearance.ts'
import { supportKey } from '../src/garment-support/support.ts'
import { shapeBody } from './files.ts'

const digest = (view: ArrayBufferView) => bakeDigest(new Uint8Array(view.buffer, view.byteOffset, view.byteLength))
test('digestValues hashes only the selected bytes', () => {
  const data = Uint8Array.of(1, 2, 3, 4)
  assert.equal(digestValues(new DataView(data.buffer, 1, 2)), bakeDigest(Uint8Array.of(2, 3)))
})
for (const name of ['keeper', 'watchman'])
  test(name + ' keeps both garment bake cache keys', () => {
    const recipe = appearance(
      JSON.parse(readFileSync(new URL('./fixtures/author/' + name + '.json', import.meta.url), 'utf8')),
    )
    const body = shapeBody(recipe.base, recipe.body)
    const poses = checkPoses(body.rig)
    const points = digest(body.positions),
      joints = digest(Uint32Array.from(body.joints)),
      weights = digest(Float64Array.from(body.weights))
    assert.equal(
      clearanceKey(body, poses),
      bakeDigest(
        JSON.stringify([
          body.rig.joints,
          points,
          digest(Uint32Array.from(body.indices)),
          joints,
          weights,
          poses.map((pose) => digest(pose.rotations)),
        ]),
      ),
    )
    assert.equal(
      supportKey(body, poses),
      bakeDigest(
        JSON.stringify([
          points,
          body.rig.joints,
          undefined,
          joints,
          weights,
          digest(Float32Array.from(poses.flatMap((pose) => Array.from(pose.rotations)))),
        ]),
      ),
    )
  })
