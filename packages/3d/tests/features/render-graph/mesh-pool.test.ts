import { expect, test } from 'bun:test'
import { BufferGeometry, MeshBasicMaterial, Scene } from 'three/webgpu'
import { nextMesh, stencilMesh, stencilOrder } from '../../../src/figure-draw/render/geometry.ts'
import { meshPool } from '../../../src/render-graph/geometry/pool.ts'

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
  for (const submit of [pool.add, () => nextMesh(scene, geometry, material)]) {
    pool.begin()
    const masked = submit(geometry, material)
    const original = masked.onBeforeRender
    stencilMesh(masked, { reference: 9, order: 2 })
    expect(stencilOrder.get(masked)).toBe(2)
    expect(masked.onBeforeRender).not.toBe(original)
    pool.begin()
    const plain = submit(geometry, material)
    expect(plain).toBe(masked)
    stencilMesh(plain)
    expect(stencilOrder.get(plain)).toBeUndefined()
    expect(plain.onBeforeRender).toBe(original)
  }
  pool.destroy()
})
