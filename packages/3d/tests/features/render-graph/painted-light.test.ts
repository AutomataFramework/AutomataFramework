import { mesh as meshShader } from '../../../src/shaders/forward/programs.ts'
import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { bufferKey } from '../../../src/figure-draw/parts/buffers.ts'
import { dispose, own, type Lifetime } from '../../../src/geometry/lifetime.ts'
import { paintedVertices, rememberColours, withoutTint } from '../../../src/geometry/vertex-colour.ts'
import { plantedGeometry, surfaceCache } from '../../../src/render-graph/surfaces/cache.ts'

function textures() {
  const uploads: number[][] = []
  const active = new Set<object>()
  const owner = {
    gpu: { limits: { maxTextureSize: 2 } },
    texture(name: string) {
      const texture = {
        write(values: Float32Array) {
          if (name === 'records') uploads.push([...values])
        },
        destroy() {
          expect(active.delete(texture)).toBe(true)
        },
      }
      active.add(texture)
      return texture
    },
  } as unknown as RenderOwner
  return { uploads, active, owner }
}

const data = new Float32Array(256)
test('windblown instances stay out of rigid mesh culling', () => {
  const { owner } = textures()
  const cache = surfaceCache(owner, false)
  const vertices = new Float32Array(33)
  const batch = { geometry: { vertices }, uniforms: data, instances: new Float32Array(16) }
  const command = { shader: meshShader, data, vertices, batch }
  const rigid = cache.bind(command)
  expect(rigid.rigid).toBe(vertices)
  plantedGeometry.set(batch, rigid.geometry)
  const planted = cache.bind(command)
  expect(planted.features).toContain('WIND')
  expect(planted.rigid).toBeUndefined()
  cache.destroy()
})

test('cached and instanced draws share clamped vertex light until the model is released', () => {
  const lifetime: Lifetime = new Set()
  const original = own(lifetime, new Float32Array(33))
  rememberColours(original, [-0.1, 0.5, 1.1], [0, 0, 0], 1, [1, 1, 1])
  const geometry = withoutTint({ vertices: original }, true)
  const { vertices } = geometry
  const { owner, active, uploads } = textures()
  const cache = surfaceCache(owner, false)
  const batch = { geometry, uniforms: data }
  const command = { shader: meshShader, data, vertices, batch }
  const painted = cache.bind(command).inputs.painted
  expect(painted).toBeDefined()
  const instances = new Float32Array(32)
  expect(cache.bind({ ...command, batch: { ...batch, instances } }).inputs.painted).toBe(painted)
  cache.begin()
  expect(cache.bind(command).inputs.painted).toBe(painted)
  expect(uploads).toEqual([[0, 128, 255, 0, 0, 128, 255, 0, 0, 128, 255, 0, 0, 0, 0, 0]])
  dispose(lifetime)
  expect(active.has(painted as object)).toBe(false)
  cache.destroy()
  expect(active.size).toBe(0)
})

test('imported light preserves grey, neutral and overbright bytes without tinting the texture', () => {
  const vertices = new Float32Array(33)
  const colours = [32, 32, 32, 128, 128, 128, 192, 137, 83]
  rememberColours(
    vertices,
    colours.map((value) => value / 255),
    [2, 0, 1],
    3,
    [1, 1, 1],
  )
  const source = { vertices }
  const off = withoutTint(source, false)
  const light = withoutTint(source, true)
  expect(paintedVertices.get(off.vertices)).toBeUndefined()
  expect(light.vertices.slice(8, 11)).toEqual(new Float32Array([1, 1, 1]))
  expect(paintedVertices.get(light.vertices)).toEqual(new Uint8Array([192, 137, 83, 32, 32, 32, 128, 128, 128]))
})

test('live geometry refreshes and grows painted records without retaining earlier allocations', () => {
  const lifetime: Lifetime = new Set()
  const slot = own(lifetime, {})
  const { owner, active, uploads } = textures()
  const cache = surfaceCache(owner, false)
  function bind(count: number, value: number) {
    const vertices = new Float32Array(count * 11)
    const geometry = { vertices }
    bufferKey.set(geometry, slot)
    paintedVertices.set(vertices, new Uint8Array(count * 3).fill(value))
    return cache.bind({ vertices, shader: meshShader, data, batch: { geometry, uniforms: data } }).inputs.painted
  }
  const first = bind(3, 42)
  expect(first).toBeDefined()
  expect(bind(3, 125)).toBe(first)
  expect(uploads.at(-1)?.[0]).toBe(125)
  const larger = bind(6, 80)
  expect(larger).not.toBe(first)
  expect(active.has(first as object)).toBe(false)
  expect(bind(3, 35)).toBe(larger)
  dispose(lifetime)
  expect(active.has(larger as object)).toBe(false)
  cache.destroy()
  expect(active.size).toBe(0)
})
