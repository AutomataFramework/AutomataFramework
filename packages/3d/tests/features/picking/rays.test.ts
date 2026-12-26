import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { Matrix4, SphereGeometry } from 'three/webgpu'
import { meshHit } from '../../../src/picking/tree.ts'
import {
  boxesTouch3D,
  createMeshBox3D,
  createMeshSphere3D,
  createMeshCapsule3D,
  createMeshPlane3D,
  createMeshHeightmap3D,
  createMeshCylinder3D,
  rayBox3D,
  rayMesh3D,
  raySphere3D,
} from '../../../src/index.ts'

const ray = { origin3D: { x: 0, y: 0, z: 3 }, direction3D: { x: 0, y: 0, z: -2 } }
test('A-29 editor rays agree with plain rays without changing a byte of the renderer mesh', () => {
  const geometry = new SphereGeometry(1, 32, 16)
  const indices = geometry.index!.array
  const positions = geometry.getAttribute('position').array
  const hash = () =>
    [geometry.index!.array, ...Object.values(geometry.attributes).map((value) => value.array)].map((array) =>
      createHash('sha256')
        .update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength))
        .digest('hex'),
    )
  const before = hash()
  const model = new Matrix4()
  for (const x of [0.15, -0.21, 1.2]) {
    const shot = { ...ray, origin3D: { ...ray.origin3D, x } }
    const plain = rayMesh3D(shot, { positions, indices })
    const fast = meshHit(shot, geometry, model)
    if (x > 1) expect([plain, fast]).toEqual([null, null])
    else expect(fast!.distance).toBeCloseTo(plain!.distance, 7)
  }
  expect(hash()).toEqual(before)
})
test('A-29 generated shapes, inside rays and touching faces use world distances', () => {
  const box = { low3D: { x: -1, y: -1, z: -1 }, high3D: { x: 1, y: 1, z: 1 } }
  const centre = { x: 0, y: 0, z: 0 }
  expect(boxesTouch3D(box, { low3D: box.high3D, high3D: box.high3D })).toBe(true)
  expect(rayBox3D(ray, box)?.distance).toBe(2)
  expect(raySphere3D(ray, centre, 1)?.distance).toBe(2)
  expect(rayBox3D({ ...ray, origin3D: centre }, box)?.distance).toBe(1)
  for (const mesh of [createMeshBox3D(), createMeshSphere3D(), createMeshCylinder3D(), createMeshCapsule3D()])
    expect(rayMesh3D(ray, mesh)?.distance).toBeCloseTo(2.5)
  const down = { origin3D: { x: 0.25, y: 2, z: 0.25 }, direction3D: { x: 0, y: -1, z: 0 } }
  expect(rayMesh3D(down, createMeshPlane3D())?.distance).toBe(2)
  expect(
    rayMesh3D(
      down,
      createMeshHeightmap3D([
        [1, 1],
        [1, 1],
      ]),
    )?.distance,
  ).toBe(1)
})
