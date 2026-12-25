import { atmospherePresets3D as air } from '../../src/scene.ts'
import { decal3D } from '../../src/vintage/figures/decal.ts'
import { expect, test } from 'bun:test'
import { vintageDefaults3D, type PointLight3D } from '../../src/vintage.ts'
import { packLights3D } from '../../src/vintage/light/lights.ts'
import { caster3D, gpuShadow3D } from '../../src/vintage/light/pass.ts'
import { lighting3D, sunMatrix3D } from '../../src/vintage/light/sun.ts'
import { fragmentGLSL } from '../../src/vintage/light/headers.ts'
import { resources3D } from '../../src/vintage/materials/resources.ts'
import { screenShaders3D } from '../../src/vintage/screen/shaders.ts'
import { scene3D } from '../../src/vintage/scene/scene.ts'
import { mesh3D } from '../../src/vintage/figures/mesh.ts'
import { splat3D } from '../../src/vintage/figures/splats.ts'
import type { GraphicsBackend3D } from '@automataframework/3d'

const origin = { x: 0, y: 0, z: 0 }
const lamp: PointLight3D = { position3D: origin, colour: [1, 0.5, 0], strength: 1, radius: 2 }
test('RST-23 nearest 32 active lights use 96 vectors and break ties by id then input order', () => {
  const lights = Array.from({ length: 33 }, (_, index) => ({ ...lamp, position3D: { ...origin, x: 33 - index } }))
  const packed = packLights3D([{ ...lamp, strength: 0 }, { ...lamp, radius: 0 }, ...lights], origin, 0)
  expect(packed.length).toBe(96 * 4)
  expect(Array.from(packed.filter((_, i) => i % 12 === 0))).toEqual(Array.from({ length: 32 }, (_, i) => i + 1))
  const tied = packLights3D(
    [
      { ...lamp, id: 'z' },
      { ...lamp, id: 'a', strength: 3 },
      { ...lamp, id: 'a', strength: 2 },
    ],
    origin,
    0,
  )
  expect([tied[7], tied[19], tied[31]]).toEqual([3, 2, 1])
})
test('cone encodes both angles and seeded flicker is replayable and optional', () => {
  const cone = { direction3D: { x: 0, y: -2, z: 0 }, innerCos: 0.75, outerCos: 0.5 }
  const flicker = { amplitude: 0.4, rate: 2, seed: 7 }
  const sample = (time: number, still = false) => packLights3D([{ ...lamp, cone, flicker }], origin, time, still)
  expect(Array.from(sample(0).slice(8, 12))).toEqual([0, -2.75, 0, 0.5])
  expect(sample(0.125)).toEqual(sample(0.125))
  expect(sample(0)[7]).not.toBe(sample(0.125)[7])
  expect(sample(0.125, true)[7]).toBe(1)
  expect(sample(0, true)).toEqual(sample(0.125, true))
})
test('RST-24 sun projection keeps a ray on one texel and snaps sub-texel focus drift', () => {
  const sun = { x: 2, y: 1, z: -1 }
  const matrix = sunMatrix3D(sun, origin, 8)
  const along = (i: number) => 2 * matrix[i]! + matrix[i + 4]! - matrix[i + 8]!
  expect(along(0)).toBeCloseTo(0)
  expect(along(1)).toBeCloseTo(0)
  expect(along(2)).toBeLessThan(0)
  const vertical = { x: 0, y: 1, z: 0 }
  const at = (x: number) => sunMatrix3D(vertical, { ...origin, x }, 8)
  expect(at(0.004)).toEqual(at(0))
  expect(Math.abs(at(0.016)[12]!)).toBe(2 / 1024)
  expect(lighting3D(vintageDefaults3D, origin)[407]).toBe(1)
  expect(
    lighting3D(
      { ...vintageDefaults3D, atmosphere: { ...vintageDefaults3D.atmosphere, ambientStrength: 0 } },
      origin,
    )[407],
  ).toBe(0)
  const contactPools = [{ position3D: sun, radius: 2, strength: 0.5 }]
  expect(Array.from(lighting3D({ ...vintageDefaults3D, contactPools }, origin).slice(408, 417))).toEqual([
    2, 1, -1, 2, 0.5, 0, 0, 0, 0,
  ])
})
test('RST-85 shadow map and frame lighting release once with matching byte deltas', () => {
  const deltas: number[] = []
  const resources = resources3D({ account: (bytes: number) => deltas.push(bytes) } as unknown as GraphicsBackend3D)
  const item = { createView() {}, destroy() {} }
  const device = { createTexture: () => item, createBuffer: () => item } as unknown as GPUDevice
  const globals = {
    GPUBufferUsage: { UNIFORM: 64, COPY_DST: 8 },
    GPUTextureUsage: { TEXTURE_BINDING: 4, RENDER_ATTACHMENT: 16 },
  }
  Object.assign(globalThis, globals)
  try {
    gpuShadow3D(device, resources)
    resources.close()
    resources.close()
    expect(deltas).toEqual([4194304, 2144, -2144, -4194304])
  } finally {
    for (const key of Object.keys(globals)) Reflect.deleteProperty(globalThis, key)
  }
})
const singleVector =
  /^(?:bool|float|int|uint|[biu]?vec[234]|[iu]?sampler(?:2D|3D|Cube|2DArray)|sampler(?:2D|Cube|2DArray)Shadow)$/
const matrixType = /^mat([234])(?:x[234])?$/
function uniformVectors(source: string) {
  let count = 0
  for (const [declaration] of source.matchAll(/\buniform\s+[^;]+;/g)) {
    const match = /^uniform\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+\w+\s*(?:\[\s*(\d+)\s*\])?\s*;$/.exec(declaration)
    const type = match?.[1] ?? ''
    const columns = matrixType.exec(type)?.[1]
    if (!match || (!columns && !singleVector.test(type))) throw Error('Uncounted uniform ' + declaration)
    count += Number(match[2] ?? 1) * Number(columns ?? 1)
  }
  return count
}
test('RST-23 matrix arrays count columns and unsupported uniform types fail closed', () => {
  expect(uniformVectors('uniform mat4 view; uniform highp mat3x2 transforms[5];')).toBe(19)
  expect(uniformVectors('uniform vec3 tint; uniform usampler2D ids; uniform samplerCubeShadow depth;')).toBe(3)
  expect(() => uniformVectors('struct Light { vec3 colour; vec4 position; }; uniform Light lamps[32];')).toThrow(
    'Uncounted uniform',
  )
  expect(() => uniformVectors('uniform mat5 invalid;')).toThrow('Uncounted uniform')
})
test('RST-23 all Vintage fragment programs fit the 224-vector WebGL2 minimum', () => {
  // Transparent and faded draws reuse the same programs, with blending enabled.
  for (const shader of [scene3D, mesh3D, splat3D, decal3D]) {
    const vectors = uniformVectors(fragmentGLSL + shader.fragment)
    expect(vectors).toBeGreaterThanOrEqual(96)
    expect(vectors).toBeLessThanOrEqual(224)
    expect(uniformVectors(caster3D(shader).fragment)).toBeLessThanOrEqual(224)
  }
  for (const pack of [true, false]) expect(uniformVectors(screenShaders3D(pack).fragment)).toBeLessThanOrEqual(224)
})

test('night changes the sky and sun fill while retaining amber lamp colour', () => {
  const settings = { ...vintageDefaults3D, pointLights: [lamp] }
  const day = lighting3D({ ...settings, atmosphere: air['vintage-day']! }, origin)
  const night = lighting3D({ ...settings, atmosphere: air['vintage-night']! }, origin)
  expect(night.subarray(4, 8)).toEqual(day.subarray(4, 8))
  expect(night[404]).toBeLessThan(night[406]!)
  expect(day[404]).toBeGreaterThan(day[406]!)
})
