import { expect, test } from 'bun:test'
import { boneRows3D, jointLimit3D, type GraphicsBackend3D } from '../../../src/index.ts'
import { boneRowsGLSL, boneRowsWGSL, boneRowPool3D } from '../../../src/gpu.ts'
import { readGlb3D, readRig3D, remapJoints3D } from '../../../src/scene.ts'
import { bendyFull87, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'

test('RST-102 both rig readers keep 128 joints and name both counts at 129', () => {
  const file = 'figure.glb'
  const model = checked(readGlb3D(file, glb(bendyFull87())))
  const { nodes, skins } = model.source
  const skin = skins[0]!
  delete skin.inverseBindMatrices
  function append() {
    skin.joints.push(nodes.push({ name: 'extra' + nodes.length, children: [] }) - 1)
  }
  while (skin.joints.length < 128) append()
  const rig = checked(readRig3D(model, file))
  expect(rig.joints).toHaveLength(128)
  expect(checked(remapJoints3D(rig, model, file))).toEqual([...Array(128).keys()])
  append()
  for (const result of [readRig3D(model, file), remapJoints3D(rig, model, file)]) {
    if (result.ok) throw Error('Accepted 129 joints')
    expect(result.problems.map(({ message }) => message)).toEqual([
      'figure.glb has 129 joints and a figure can have 128.',
    ])
  }
})

test('RST-102 both shader blocks read the same three vec4 columns per joint', () => {
  const matrices = [...Array(32).keys()]
  const rows = new Float32Array(24)
  expect(boneRows3D([1, 0], matrices, rows)).toBe(rows)
  expect([...rows]).toEqual([16, 20, 24, 28, 17, 21, 25, 29, 18, 22, 26, 30, 0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14])
  expect(boneRows3D([1], matrices).byteLength).toBe(48)
  expect(boneRows3D(Array(jointLimit3D).fill(0), matrices).byteLength).toBe(6144)
  expect(boneRowsGLSL).toBe('layout(std140) uniform BoneRows { mat3x4 boneRows[128]; };')
  expect(boneRowsWGSL(2, 7)).toBe('@group(2) @binding(7) var<uniform> boneRows: array<mat3x4f, 128>;')
  expect(() => boneRows3D([2], matrices)).toThrow('missing joint 2')
  expect(() => boneRows3D([1], matrices, new Float32Array(11))).toThrow('destination')
})

for (const kind of ['webgl2', 'webgpu'])
  test('RST-102 one upload per rows array per frame and balanced reuse on ' + kind, () => {
    const sizes: number[] = [],
      charges: number[] = [],
      writes: number[] = []
    const freed: object[] = []
    const record = (_target: unknown, offset: number, data: Float32Array) => {
      expect(offset).toBe(0)
      writes.push(data[0]!)
    }
    const gl = {
      UNIFORM_BUFFER: 35345,
      DYNAMIC_DRAW: 35048,
      createBuffer: () => ({}),
      bindBuffer() {},
      bufferData(target: number, size: number) {
        expect(target).toBe(gl.UNIFORM_BUFFER)
        sizes.push(size)
      },
      bufferSubData: record,
      deleteBuffer: (buffer: object) => freed.push(buffer),
    }
    const device = {
      createBuffer({ size }: GPUBufferDescriptor) {
        sizes.push(size)
        return {
          destroy() {
            freed.push(this)
          },
        }
      },
      queue: { writeBuffer: record },
    }
    const backend = { native: () => ({ kind, gl, device }), account: (delta: number) => charges.push(delta) }
    const pool = boneRowPool3D(backend as unknown as GraphicsBackend3D)
    const first = new Float32Array(12).fill(1),
      second = first.slice()
    const usage = Object.getOwnPropertyDescriptor(globalThis, 'GPUBufferUsage')
    Object.defineProperty(globalThis, 'GPUBufferUsage', { configurable: true, value: { UNIFORM: 64, COPY_DST: 8 } })
    try {
      pool.begin()
      const one = pool.buffer(first)
      expect(pool.buffer(first)).toBe(one)
      const two = pool.buffer(second)
      expect(two).not.toBe(one)
      first[0] = 2
      pool.begin()
      expect(pool.buffer(first)).toBe(one)
      expect(pool.buffer(first)).toBe(one)
      expect(pool.buffer(second.slice())).toBe(two)
      expect(writes).toEqual([1, 1, 2, 1])
      expect(sizes).toEqual([6144, 6144])
      expect(charges).toEqual([6144, 6144])
      pool.close()
      pool.close()
      expect(freed).toEqual([one, two])
      expect(charges).toEqual([6144, 6144, -6144, -6144])
    } finally {
      if (usage) Object.defineProperty(globalThis, 'GPUBufferUsage', usage)
      else Reflect.deleteProperty(globalThis, 'GPUBufferUsage')
    }
  })
