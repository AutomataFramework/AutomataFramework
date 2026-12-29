import { clothFrame } from '../../lib/cloth.ts'
import { expect, test } from 'bun:test'
import { Mesh, MeshBasicMaterial, OrthographicCamera, Scene } from 'three/webgpu'
import type { GpuTexture, RenderOwner, TextureDescription } from '@automataframework/core/render'
import { replaceable3D, dispose } from '../../../src/geometry/lifetime.ts'
import { batchCache } from '../../../src/figure-draw/render/cache.ts'
import { batchPass } from '../../../src/figure-draw/render/pass.ts'

test('plain batches retain draw slots and uploads until the pass releases them', () => {
  const material = new MeshBasicMaterial()
  const seen = new Set<Mesh>()
  const textures = new Set<object>()
  const uploads: string[] = []
  const retired: string[] = []
  let bytes = 0
  const owner = {
    gpu: { limits: { maxTextureSize: 64 } },
    programs: { program: () => ({ material, inputs: [] }) },
    renderer: {
      render(scene: Scene) {
        for (const mesh of scene.children) {
          if (!(mesh instanceof Mesh) || seen.has(mesh)) continue
          seen.add(mesh)
          const release = () => {
            seen.delete(mesh)
            mesh.removeEventListener('dispose', release)
          }
          mesh.addEventListener('dispose', release)
        }
      },
    },
    texture(name: string, { width, height, filter }: TextureDescription) {
      const size = width * height * (name === 'pigment' ? 4 : 16)
      bytes += size
      const texture = {
        write: () => uploads.push(name + ' ' + filter),
        destroy() {
          textures.delete(texture)
          bytes -= size
        },
      }
      textures.add(texture)
      return texture
    },
  } as unknown as RenderOwner
  const scene = new Scene()
  const pass = batchPass(owner, scene)
  const camera = new OrthographicCamera()
  const colour = { description: { width: 8, height: 8 } } as GpuTexture
  const geometryData = { vertices: new Float32Array(33) }
  const joints = new Float32Array(12)
  const cloth = clothFrame(geometryData, new Float32Array(24))(joints, new Float32Array(4))
  const batch = { geometry: geometryData, uniforms: new Float32Array(40), joints }
  function frame() {
    pass.begin()
    pass.draw(colour, { draws: [batch] }, camera)
    const first = scene.children[0] as Mesh
    pass.draw(colour, { draws: [batch], blend: true }, camera)
    expect(scene.children[0]).not.toBe(first)
    pass.draw(colour, { draws: [{ ...batch, shading: 'raw' }] }, camera)
    pass.finish()
    return first
  }
  const first = frame()
  const geometry = first.geometry
  geometry.addEventListener('dispose', () => retired.push('geometry'))
  scene.addEventListener('dispose', () => retired.push('scene'))
  expect(uploads).toEqual(['pigment linear', 'cloth nearest', 'offsets nearest', 'pigment nearest'])
  const held = bytes
  for (let i = 0; i < 20; i++) {
    expect(frame()).toBe(first)
    expect(first.geometry).toBe(geometry)
    expect(seen.size).toBe(3)
    expect(bytes).toBe(held)
  }
  expect(uploads).toHaveLength(4)
  cloth.offsets[1] = 1
  frame()
  expect(uploads.slice(4)).toEqual(['offsets nearest'])
  cloth.offsets = new Float32Array(4)
  frame()
  expect(bytes).toBe(held)
  expect(retired).toEqual([])
  pass.destroy()
  expect(retired.toSorted()).toEqual(['geometry', 'scene'])
  expect(seen.size).toBe(0)
  expect(textures.size).toBe(0)
  expect(bytes).toBe(0)
})

test('live edits, instance frames and pass destruction each release the buffers they own', () => {
  const cache = batchCache({} as RenderOwner)
  const lifetime = new Set<() => void>()
  const vertices = replaceable3D(lifetime, () => new Float32Array(33))
  const geometry = { vertices: vertices(), live: {} }
  const batch = { geometry, uniforms: new Float32Array(40) }
  const retired: string[] = []
  const live = cache.geometry(batch, false, true)
  live.addEventListener('dispose', () => retired.push('live'))
  const instance = cache.geometry({ ...batch, instances: new Float32Array(16) }, false, false)
  instance.addEventListener('dispose', () => retired.push('instance'))
  cache.begin()
  expect(retired).toEqual(['instance'])
  expect(cache.geometry(batch, false, true)).toBe(live)
  geometry.vertices = vertices()
  expect(retired).toEqual(['instance', 'live'])
  const edited = cache.geometry(batch, false, true)
  expect(edited).not.toBe(live)
  edited.addEventListener('dispose', () => retired.push('edited'))
  cache.destroy()
  dispose(lifetime)
  expect(retired).toEqual(['instance', 'live', 'edited'])
})
