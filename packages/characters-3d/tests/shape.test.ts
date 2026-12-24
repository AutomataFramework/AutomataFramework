import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { add3D, cross3D, dot3D, normalize3D, subtract3D } from '@automataframework/core'
import { automataBase3D } from '@automataframework/base-3d'
import { boneNames3D, compose3D, poseFigure3D, readGlb3D, readRig3D, readSkin3D } from '@automataframework/3d/scene'
import { controlLimits3D, defaultAppearance3D, shapeBody3D, shapeFace3D } from '../src/author.ts'

type Mesh = ReturnType<typeof shapeFace3D>
const tolerance = 1 / 65536
const identity = compose3D({ x: 0, y: 0, z: 0 })

function restHeight(mesh: Mesh) {
  const { positions, normals, joints, weights, rig } = mesh
  assert.equal(rig.joints.length, 63)
  assert.equal(weights.length, (positions.length / 3) * 4)
  assert.equal(joints.length, weights.length)
  assert.equal(normals.length, positions.length)
  const matrices: number[] = []
  poseFigure3D(rig, [], identity, matrices)
  let low = Infinity,
    high = -Infinity
  for (let index = 0; index < positions.length; index += 3) {
    const x = positions[index]!,
      y = positions[index + 1]!,
      z = positions[index + 2]!
    assert.ok(Math.abs(Math.hypot(normals[index]!, normals[index + 1]!, normals[index + 2]!) - 1) < 1e-6)
    let sum = 0
    const skinned = [0, 0, 0]
    for (let slot = 0; slot < 4; slot++) {
      const offset = (index / 3) * 4 + slot,
        weight = weights[offset]!,
        joint = joints[offset]!
      assert.ok(weight >= 0 && joint >= 0 && joint < 63 && Number.isInteger(joint))
      sum += weight
      for (let row = 0; row < 3; row++) {
        const start = joint * 16 + row
        skinned[row] =
          skinned[row]! +
          weight * (matrices[start]! * x + matrices[start + 4]! * y + matrices[start + 8]! * z + matrices[start + 12]!)
      }
    }
    assert.ok(Math.abs(sum - 1) < 1e-12)
    assert.ok(Math.hypot(skinned[0]! - x, skinned[1]! - y, skinned[2]! - z) <= tolerance)
    low = Math.min(low, skinned[1]!)
    high = Math.max(high, skinned[1]!)
  }
  assert.ok(Math.abs(low) < tolerance)
  return high - low
}

function smooth(reference: Float32Array, mesh: Mesh, control: string) {
  const { positions, indices } = mesh
  let maximum = 0
  const delta = positions.map((value, index) => value - reference[index]!)
  for (const change of delta) maximum = Math.max(maximum, Math.abs(change))
  assert.ok(maximum > 0.001, control + ' should move the surface')
  for (let corner = 0; corner < indices.length; corner++) {
    const start = indices[corner]! * 3,
      end = indices[corner % 3 === 2 ? corner - 2 : corner + 1]! * 3
    const distance = (points: Float32Array) =>
      Math.hypot(
        points[start]! - points[end]!,
        points[start + 1]! - points[end + 1]!,
        points[start + 2]! - points[end + 2]!,
      )
    assert.ok(distance(delta) < distance(reference) + tolerance, control + ' should blend across neighbouring vertices')
  }
}

function checkSeams(reference: Float32Array, mesh: Mesh) {
  const first = new Map<string, number>()
  let seams = 0
  for (let index = 0; index < reference.length; index += 3) {
    const key = reference.subarray(index, index + 3).join()
    const other = first.get(key)
    if (other === undefined) first.set(key, index)
    else {
      for (const buffer of [mesh.positions, mesh.normals])
        assert.deepEqual(buffer.subarray(index, index + 3), buffer.subarray(other, other + 3))
      seams++
    }
  }
  assert.ok(seams > 1000)
}

const read = (values: Float32Array, index: number) => ({
  x: values[index]!,
  y: values[index + 1]!,
  z: values[index + 2]!,
})

function checkNormalAtFront(mesh: Mesh) {
  const { positions, normals, indices } = mesh
  let front = -1
  for (let index = 0; index < positions.length; index += 3)
    if (positions[index + 1]! > 1.3 && (front < 0 || positions[index + 2]! > positions[front + 2]!)) front = index
  const nose = read(positions, front)
  const sum = { x: 0, y: 0, z: 0 }
  for (let corner = 0; corner < indices.length; corner++) {
    const vertex = read(positions, indices[corner]! * 3)
    if (vertex.x !== nose.x || vertex.y !== nose.y || vertex.z !== nose.z) continue
    const triangle = corner - (corner % 3)
    const edge = (step: number) => subtract3D(read(positions, indices[triangle + ((corner + step) % 3)]! * 3), nose)
    add3D(sum, cross3D(edge(1), edge(2)), sum)
  }
  assert.ok(dot3D(normalize3D(sum), read(normals, front)) > 1 - 1e-6)
}

for (const { id, asset } of automataBase3D) {
  const { body, face } = defaultAppearance3D(id)
  const limits = controlLimits3D(id)
  const neutral = shapeBody3D(id, body)
  const reference = neutral.positions

  test(id + ' RST-38 neutral controls preserve every base vertex and joint', () => {
    const bytes = readFileSync(new URL('../../base-3d/' + asset.path, import.meta.url))
    const model = readGlb3D(asset.path, bytes)
    assert.ok(model.ok)
    const rig = readRig3D(model.value, asset.path, boneNames3D('own'))
    const skin = readSkin3D(model.value, asset.path)
    assert.ok(rig.ok && skin.ok)
    const source = model.value.meshes[0]!
    for (const mesh of [neutral, shapeFace3D(neutral, face)]) {
      assert.deepEqual(mesh.positions, new Float32Array(source.positions))
      assert.deepEqual(mesh.normals, new Float32Array(source.normals))
      assert.deepEqual(mesh.rig, rig.value)
      assert.deepEqual(mesh.weights, skin.value.primitives[0]!.weights)
      assert.deepEqual(mesh.joints, skin.value.primitives[0]!.joints)
      assert.ok(Math.abs(restHeight(mesh) - body.height / 100) < 0.001)
    }
  })

  test(id + ' RST-38 a grounded skinned figure reaches its requested height', () => {
    for (const height of [140, 174, 187.5, 210]) {
      const shaped = shapeBody3D(id, { ...body, height })
      const mesh = shapeFace3D(shaped, face)
      assert.deepEqual(mesh.positions, shaped.positions)
      assert.equal(Math.min(...mesh.positions.filter((_, index) => index % 3 === 1)), 0)
      assert.ok(Math.abs(restHeight(mesh) - height / 100) < 0.001)
      for (const joint of mesh.rig.joints) {
        const original = neutral.rig.joints.find((other) => other.name === joint.name)!
        assert.ok(Math.abs(joint.bind[13]! - (original.bind[13]! * height) / body.height) < 0.0001)
      }
    }
    assert.throws(() => shapeBody3D(id, { ...body, height: 211 }))
    assert.throws(() => shapeFace3D(neutral, { ...face, width: -1 }))
  })

  test(id + ' each body and face control deforms a continuous surface', () => {
    for (const [key, { neutral: middle, max }] of Object.entries(limits.body)) {
      const mesh = shapeBody3D(id, { ...body, [key]: (middle + max) / 2 })
      smooth(reference, mesh, key)
      assert.ok(Math.abs(restHeight(mesh) - (key === 'height' ? (middle + max) / 2 : body.height) / 100) < 0.001)
    }
    for (const key of Object.keys(face)) {
      const mesh = shapeFace3D(neutral, { ...face, [key]: 1 })
      smooth(reference, mesh, key)
      assert.ok(Math.abs(restHeight(mesh) - body.height / 100) < 0.001)
      for (let index = 0; index < reference.length; index += 3)
        if (reference[index + 1]! < body.height / 100 - 0.32)
          for (let axis = 0; axis < 3; axis++) assert.equal(mesh.positions[index + axis], reference[index + axis])
    }
  })

  test(id + ' shoulder and hip edits move both sides of the rig and the skin together', () => {
    for (const [control, bone] of [
      ['shoulders', 'upperarm'],
      ['hips', 'thigh'],
    ] as const) {
      const mesh = shapeBody3D(id, { ...body, [control]: 1 })
      const shift = (side: string) => {
        const joint = mesh.rig.joints.findIndex((entry) => entry.name === bone + '_' + side)
        return mesh.rig.joints[joint]!.bind[12]! - neutral.rig.joints[joint]!.bind[12]!
      }
      assert.ok(shift('l') > 0.01 && shift('r') < -0.01)
      assert.ok(Math.abs(shift('l') + shift('r')) < 0.001)
    }
    const tilted = shapeBody3D(id, { ...body, height: 174, headTilt: -15 })
    checkNormalAtFront(tilted)
    const sculpted = shapeFace3D(tilted, { ...face, nose: 1, bridge: 0.1, asymmetry: 0.9 })
    checkNormalAtFront(sculpted)
    assert.notDeepEqual(sculpted.normals, tilted.normals)
  })

  test(id + ' face offsets mirror across the nose unless asymmetry is requested', () => {
    const centre = id === automataBase3D[0].id ? 0.00000485 : -0.001204
    const symmetric = shapeFace3D(neutral, {
      ...face,
      eyeSize: 0.9,
      eyeTilt: 0.2,
      width: 0.8,
      jaw: 0.7,
      lips: 0.8,
      nose: 0.7,
    })
    const asymmetric = shapeFace3D(neutral, { ...face, asymmetry: 1 })
    const pairs = new Map<string, number>()
    let mirrored = 0,
      skewed = 0
    for (let index = 0; index < reference.length; index += 3) {
      const x = reference[index]! - centre,
        y = reference[index + 1]!,
        z = reference[index + 2]!
      if (Math.abs(x) < 0.002 || y < body.height / 100 - 0.27 || z < 0.04) continue
      const key = [Math.abs(x), y, z].map((value) => Math.round(value * 100000)).join()
      const other = pairs.get(key)
      if (other === undefined) {
        pairs.set(key, index)
        continue
      }
      if ((reference[other]! - centre) * x >= 0) continue
      const offset = (mesh: Mesh, slot: number) => mesh.positions[slot]! - reference[slot]!
      if (Math.abs(offset(symmetric, index)) > 0.0001) mirrored++
      for (let axis = 0; axis < 3; axis++) {
        const sign = axis === 0 ? -1 : 1
        assert.ok(Math.abs(offset(symmetric, index + axis) - sign * offset(symmetric, other + axis)) < tolerance)
      }
      if (Math.abs(offset(asymmetric, index + 1) - offset(asymmetric, other + 1)) > 0.001) skewed++
    }
    assert.ok(mirrored > 100 && skewed > 50, JSON.stringify({ mirrored, skewed }))
  })

  test(id + ' RST-37 sculpting from the published mesh repeats byte for byte', () => {
    for (const bound of ['min', 'max'] as const) {
      const extreme = (group: 'body' | 'face') =>
        Object.fromEntries(Object.entries(limits[group]).map(([key, range]) => [key, range[bound]]))
      const shape = () =>
        shapeFace3D(shapeBody3D(id, { ...body, ...extreme('body'), height: 174 }), { ...face, ...extreme('face') })
      const first = shape(),
        second = shape()
      assert.deepEqual(first.positions, second.positions)
      assert.deepEqual(first.normals, second.normals)
      assert.deepEqual(first.rig, second.rig)
      assert.notDeepEqual(
        first.rig.joints.find((joint) => joint.name === 'head')!.rotation3D,
        neutral.rig.joints.find((joint) => joint.name === 'head')!.rotation3D,
      )
      assert.ok(Math.abs(restHeight(first) - 1.74) < 0.001)
      checkSeams(reference, first)
    }
    assert.deepEqual(shapeBody3D(id, body).positions, reference)
  })
}
