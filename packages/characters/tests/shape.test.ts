import { shapeBody } from './files.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { add3D, clamp, cross, dot, normalize3D, subtract3D } from '@automataframework/core'
import { automataBase } from '@automataframework/base-figures'
import { boneNames, compose, poseFigure, readGlb, readRig, readSkin } from '@automataframework/3d/scene'
import { controlLimits, defaultAppearance, shapeFace } from '../src/author.ts'
import { bodyRegions3D } from '../src/texture-atlas/skin.ts'

type Mesh = ReturnType<typeof shapeFace>
const tolerance = 1 / 65536
const identity = compose({ x: 0, y: 0, z: 0 })

function restHeight(mesh: Mesh) {
  const { positions, normals, joints, weights, rig } = mesh
  assert.equal(rig.joints.length, 63)
  assert.equal(weights.length, (positions.length / 3) * 4)
  assert.equal(joints.length, weights.length)
  assert.equal(normals.length, positions.length)
  const matrices: number[] = []
  poseFigure(rig, [], identity, matrices)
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
    add3D(sum, cross(edge(1), edge(2)), sum)
  }
  assert.ok(dot(normalize3D(sum), read(normals, front)) > 1 - 1e-6)
}

// Follow both eyeballs from the painted openings, joining duplicated vertices at UV seams.
function eyeTriangles(mesh: Mesh, regions: Uint8Array) {
  const { positions, indices, landmarks } = mesh
  const keys = Array.from(regions, (_, vertex) => positions.subarray(3 * vertex, 3 * vertex + 3).join())
  const incident = new Map<string, number[]>()
  const eyes = new Set<number>()
  for (let corner = 0; corner < indices.length; corner++) {
    const vertex = indices[corner]!
    const key = keys[vertex]!
    const triangle = corner - (corner % 3)
    const neighbours = incident.get(key) ?? []
    neighbours.push(triangle)
    incident.set(key, neighbours)
    if (regions[vertex] !== 8) continue
    const { x, y, z } = read(positions, vertex * 3)
    if (
      Math.abs(Math.abs(x * 1000 - landmarks.centre) - 42) < 5 &&
      Math.abs(y * 1000 - landmarks.nose - landmarks.eye - 4) < 5 &&
      z * 1000 > landmarks.front - 40
    )
      eyes.add(triangle)
  }
  for (const triangle of eyes)
    for (const vertex of indices.slice(triangle, triangle + 3))
      for (const neighbour of incident.get(keys[vertex]!)!) eyes.add(neighbour)
  for (const side of [-1, 1])
    assert.ok(
      [...eyes].some((triangle) => positions[indices[triangle]! * 3]! * side > 0),
      'missing eye triangles',
    )
  return Array.from(eyes, (triangle) => indices.slice(triangle, triangle + 3))
}

function checkEyes(triangles: number[][], rest: Float32Array, baseline: Float32Array, positions: Float32Array) {
  type Normal = ReturnType<typeof read>
  const edges = new Map<string, { before: Normal; after: Normal }>()
  const angle = (a: Normal, b: Normal) => Math.acos(clamp(dot(a, b), -1, 1))
  for (const triangle of triangles) {
    function normal(points: Float32Array) {
      const [a, b, c] = triangle.map((vertex) => read(points, vertex * 3))
      return normalize3D(cross(subtract3D(b!, a!), subtract3D(c!, a!)))
    }
    const before = normal(rest),
      after = normal(positions)
    assert.ok(dot(before, after) > 0, 'eye triangle inverted')
    for (const [index, vertex] of triangle.entries()) {
      const start = vertex * 3
      assert.deepEqual(read(positions, start), read(baseline, start), 'eyelids moved an eyeball vertex')
      const other = triangle[(index + 1) % 3]!
      const key = [start, other * 3]
        .map((offset) => rest.subarray(offset, offset + 3).join())
        .toSorted()
        .join('|')
      const adjacent = edges.get(key)
      if (adjacent) {
        const change = angle(after, adjacent.after) - angle(before, adjacent.before)
        assert.ok(Math.abs(change) < Math.PI / 9, 'eye edge changed by 20 degrees or more')
      } else edges.set(key, { before, after })
    }
  }
}

for (const { id, asset } of automataBase) {
  const { body, face } = defaultAppearance(id)
  const limits = controlLimits(id)
  const neutral = shapeBody(id, body)
  const reference = neutral.positions

  test(id + ' RST-38 neutral controls preserve every base vertex and joint', () => {
    const bytes = readFileSync(new URL('../../base-figures/' + asset.path, import.meta.url))
    const model = readGlb(asset.path, bytes)
    assert.ok(model.ok)
    const rig = readRig(model.value, asset.path, boneNames('own'))
    const skin = readSkin(model.value, asset.path)
    assert.ok(rig.ok && skin.ok)
    const source = model.value.meshes[0]!
    for (const mesh of [neutral, shapeFace(neutral, face)]) {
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
      const shaped = shapeBody(id, { ...body, height })
      const mesh = shapeFace(shaped, face)
      assert.deepEqual(mesh.positions, shaped.positions)
      assert.equal(Math.min(...mesh.positions.filter((_, index) => index % 3 === 1)), 0)
      assert.ok(Math.abs(restHeight(mesh) - height / 100) < 0.001)
      for (const joint of mesh.rig.joints) {
        const original = neutral.rig.joints.find((other) => other.name === joint.name)!
        assert.ok(Math.abs(joint.bind[13]! - (original.bind[13]! * height) / body.height) < 0.0001)
      }
    }
    assert.throws(() => shapeBody(id, { ...body, height: 211 }))
    assert.throws(() => shapeFace(neutral, { ...face, width: -1 }))
  })

  test(id + ' each body and face control deforms a continuous surface', () => {
    for (const [key, { neutral: middle, max }] of Object.entries(limits.body)) {
      const mesh = shapeBody(id, { ...body, [key]: (middle + max) / 2 })
      smooth(reference, mesh, key)
      assert.ok(Math.abs(restHeight(mesh) - (key === 'height' ? (middle + max) / 2 : body.height) / 100) < 0.001)
    }
    for (const key of Object.keys(face)) {
      const mesh = shapeFace(neutral, { ...face, [key]: 1 })
      smooth(reference, mesh, key)
      assert.ok(Math.abs(restHeight(mesh) - body.height / 100) < 0.001)
      for (let index = 0; index < reference.length; index += 3)
        if (reference[index + 1]! < body.height / 100 - 0.32)
          for (let axis = 0; axis < 3; axis++) assert.equal(mesh.positions[index + axis], reference[index + axis])
    }
  })

  test(id + ' eyelids sculpt the skin above the eyes without folding the eyeballs', () => {
    const regions = bodyRegions3D(neutral, neutral.faceFrame.reference)
    const eyes = eyeTriangles(neutral, regions)
    for (const value of [0, 1]) {
      const direction = value === 1 ? 1 : -1
      const lids = { eyelidCrease: value, eyelidHood: value }
      const cheeksAndBrow = { cheekHeight: value, cheekWidth: value, browWeight: value }
      const baseline = shapeFace(neutral, { ...face, ...cheeksAndBrow })
      for (const key of ['eyelidCrease', 'eyelidHood'] as const) {
        const mesh = shapeFace(neutral, { ...face, [key]: value })
        checkEyes(eyes, reference, reference, mesh.positions)
        smooth(reference, mesh, key)
        for (const side of [-1, 1])
          assert.ok(
            regions.some((region, vertex) => {
              const start = vertex * 3
              if (region !== 10 || reference[start]! * side <= 0) return false
              if (reference[start + 1]! * 1000 - neutral.landmarks.nose >= neutral.skinPaint.brow.height) return false
              const change = (axis: number) => direction * (mesh.positions[start + axis]! - reference[start + axis]!)
              return key === 'eyelidCrease' ? change(2) < -0.001 : change(1) < -0.001 && change(2) > 0
            }),
            key + ' should sculpt both upper lids',
          )
      }
      checkEyes(eyes, reference, reference, shapeFace(neutral, { ...face, ...lids }).positions)
      const combined = shapeFace(neutral, { ...face, ...cheeksAndBrow, ...lids })
      checkEyes(eyes, reference, baseline.positions, combined.positions)
      checkSeams(reference, combined)
    }
  })

  test(id + ' shoulder and hip edits move both sides of the rig and the skin together', () => {
    for (const [control, bone] of [
      ['shoulders', 'upperarm'],
      ['hips', 'thigh'],
    ] as const) {
      const mesh = shapeBody(id, { ...body, [control]: 1 })
      const shift = (side: string) => {
        const joint = mesh.rig.joints.findIndex((entry) => entry.name === bone + '_' + side)
        return mesh.rig.joints[joint]!.bind[12]! - neutral.rig.joints[joint]!.bind[12]!
      }
      assert.ok(shift('l') > 0.01 && shift('r') < -0.01)
      assert.ok(Math.abs(shift('l') + shift('r')) < 0.001)
    }
    const tilted = shapeBody(id, { ...body, height: 174, headTilt: -15 })
    checkNormalAtFront(tilted)
    const sculpted = shapeFace(tilted, { ...face, nose: 1, bridge: 0.1, asymmetry: 0.9 })
    checkNormalAtFront(sculpted)
    assert.notDeepEqual(sculpted.normals, tilted.normals)
  })

  test(id + ' face offsets mirror across the nose unless asymmetry is requested', () => {
    const centre = id === automataBase[0].id ? 0.00000485 : -0.001204
    const symmetric = shapeFace(neutral, {
      ...face,
      eyeSize: 0.9,
      eyeTilt: 0.2,
      width: 0.8,
      jaw: 0.7,
      lips: 0.8,
      nose: 0.7,
    })
    const asymmetric = shapeFace(neutral, { ...face, asymmetry: 1 })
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
        shapeFace(shapeBody(id, { ...body, ...extreme('body'), height: 174 }), { ...face, ...extreme('face') })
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
    assert.deepEqual(shapeBody(id, body).positions, reference)
  })
}
