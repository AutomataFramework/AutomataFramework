import { expect, test } from 'bun:test'
import { BufferGeometry, MeshBasicMaterial, Scene } from 'three/webgpu'
import { geometryFor, meshPool, stencilMesh, stencilOrder } from '../../../src/figure-draw/render/geometry.ts'

test('shared draws keep distinct slots, follow submission order and release only retired meshes', () => {
  const scene = new Scene()
  const pool = meshPool(scene)
  const geometry = new BufferGeometry()
  const first = new MeshBasicMaterial()
  const second = new MeshBasicMaterial()
  pool.begin()
  const left = pool.add(geometry, first)
  const right = pool.add(geometry, first)
  const other = pool.add(geometry, second)
  pool.finish()
  const retired: string[] = []
  for (const [name, mesh] of Object.entries({ left, right, other }))
    mesh.addEventListener('dispose', () => retired.push(name))
  geometry.addEventListener('dispose', () => retired.push('geometry'))
  first.addEventListener('dispose', () => retired.push('material'))
  expect(left).not.toBe(right)
  pool.begin()
  expect(pool.add(geometry, second)).toBe(other)
  expect(pool.add(geometry, first)).toBe(left)
  pool.finish()
  expect(scene.children.map((mesh) => mesh.renderOrder)).toEqual([0, 1])
  expect(retired).toEqual(['right'])
  pool.begin()
  pool.add(geometry, first)
  pool.finish()
  expect(retired).toEqual(['right', 'other'])
  pool.destroy()
  pool.destroy()
  expect(retired).toEqual(['right', 'other', 'left'])
  expect(scene.children).toHaveLength(0)
})

test('a reused draw drops the previous stencil order and reference callback', () => {
  const scene = new Scene()
  const geometry = new BufferGeometry()
  const material = new MeshBasicMaterial()
  const pool = meshPool(scene)

  pool.begin()
  const masked = pool.add(geometry, material)
  const original = masked.onBeforeRender
  stencilMesh(masked, { reference: 9, order: 2 })
  expect(stencilOrder.get(masked)).toBe(2)
  expect(masked.onBeforeRender).not.toBe(original)
  pool.begin()
  const plain = pool.add(geometry, material)
  expect(plain).toBe(masked)
  stencilMesh(plain)
  expect(stencilOrder.get(plain)).toBeUndefined()
  expect(plain.onBeforeRender).toBe(original)
  pool.destroy()
})

test('character ink groups face paint and keeps garment and custom region boundaries', () => {
  const regions = new Uint8Array([0, 1, 4, 5, 8, 9, 10, 17, 20])
  for (const splat of [false, true]) {
    const vertices = new Float32Array(regions.length * (splat ? 16 : 11))
    for (const bodyRegions of [false, true]) {
      const geometry = geometryFor({ vertices, regions, bodyRegions }, splat, true)
      const attribute = geometry.getAttribute('ownerRegion')
      const bytes = Array.from(regions, (_, index) => Math.round(attribute.getX(index) * 255))
      expect(bytes).toEqual(bodyRegions ? [1, 1, 1, 1, 1, 1, 1, 17, 20] : Array.from(regions))
      geometry.dispose()
    }
  }
  expect(Array.from(regions)).toEqual([0, 1, 4, 5, 8, 9, 10, 17, 20])
})
