import { expect, test } from 'bun:test'
import { BoxGeometry, IndirectStorageBufferAttribute, Matrix4, Mesh, Scene, Texture } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import { makeBuffer } from '../../../core/src/render/pictures/buffers.ts'
import { rigidDraw } from '../../src/render-graph/order/owners.ts'
import type { FrameView3D } from '../../src/render-graph/types.ts'
import { figureOffset } from '../../src/uniform-layout/shared.ts'
import { visibilityBounds } from '../../src/visibility/cull/bounds.ts'
import { bindCommands, drawBuffers } from '../../src/visibility/indirect/draw.ts'

test('bounds include every corner after rotation and nonuniform scale, and reject stale depth', () => {
  const gather = visibilityBounds()
  const scene = new Scene()
  const geometry = new BoxGeometry(2, 4, 6)
  geometry.setAttribute('weights', geometry.getAttribute('position'))
  const mesh = new Mesh(geometry)
  const draw = new Float32Array(figureOffset.model + 16)
  new Matrix4().toArray(draw)
  const model = new Matrix4()
    .makeScale(2, 3, 1)
    .premultiply(new Matrix4().makeRotationZ(Math.PI / 2))
    .setPosition(10, 0, -6)
  model.toArray(draw, figureOffset.model)
  rigidDraw.set(mesh, { vertices: new Float32Array(), inputs: { draw } })
  scene.add(mesh)
  const camera = draw.slice(0, 16)
  const frame = { width: 320, height: 180, fading: false, draws: { projection: camera } } as FrameView3D
  const read = () => gather(scene, frame).data
  const first = read()
  expect(first[18]).toBe(0)
  expect(Array.from(first.subarray(20))).toEqual([4, -2, -9, -36, 16, 2, -3, 0])
  expect(read()[18]).toBe(2)
  expect(gather(scene, { ...frame, width: 321 }).data[18]).toBe(0)
  expect(read()[18]).toBe(0)
  draw[figureOffset.model + 12] = 12
  expect(read()[18]).toBe(1)
  draw[12] = 0.001
  expect(read()[18]).toBe(1)
  camera[12] = draw[12] = 2
  expect(read()[18]).toBe(0)
  scene.add(new Mesh(geometry))
  expect(read()[18]).toBe(1)
  expect(read()[18]).toBe(1)
  scene.clear()
  read()
  scene.add(mesh)
  expect(read()[18]).toBe(0)
})

test('indirect offsets belong to a draw even when meshes share geometry', () => {
  const commands = new IndirectStorageBufferAttribute(new Uint32Array(15), 1)
  const geometry = new BoxGeometry()
  const first = new Mesh(geometry),
    second = new Mesh(geometry)
  const before = first.onBeforeRender
  const restore = bindCommands(commands, [
    { mesh: first, first: 0, count: 2 },
    { mesh: second, first: 2, count: 1 },
  ])
  const args = [] as unknown as Parameters<Mesh['onBeforeRender']>
  first.onBeforeRender(...args)
  expect(geometry.indirect).toBe(commands)
  expect(geometry.indirectOffset).toEqual([0, 20])
  first.onAfterRender(...args)
  expect(geometry.indirect).toBeNull()
  second.onBeforeRender(...args)
  expect(geometry.indirectOffset).toEqual([40])
  restore()
  expect(geometry.indirect).toBeNull()
  expect(first.onBeforeRender).toBe(before)
})

test('resizing and closing release input and indirect attributes', () => {
  let bytes = 0
  const owner = {
    buffer: ((name, use, data, size = 1) => {
      bytes += data.byteLength
      return makeBuffer(name, use, data, size, (buffer) => {
        bytes -= buffer.bytes
      })
    }) satisfies RenderOwner['buffer'],
    targets: { get: () => ({ texture: new Texture() }) },
  } as unknown as RenderOwner
  for (const count of [1, 16, 3]) {
    const buffers = drawBuffers(owner, count)
    const { commands } = buffers
    expect(commands.array.byteLength).toBe(count * 20)
    bytes += commands.array.byteLength
    commands.addEventListener('dispose', () => {
      bytes -= commands.array.byteLength
    })
    buffers.destroy()
    expect(bytes).toBe(0)
  }
})
