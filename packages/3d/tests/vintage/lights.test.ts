import { lightShafts } from '../../src/shafts/march.ts'
import { filmTemporal } from '../../src/shaders/film/screen/resolve.ts'
import { retroDefaults } from '../../src/look-engine/grid/settings.ts'
import { modeInputs } from '../lib/offline-shader.ts'
import {
  decal as decal3D,
  mesh as meshShader,
  splat as splatShader,
  scene as sceneShader,
} from '../../src/shaders/forward/programs.ts'
import { atmospherePresets as air } from '../../src/scene.ts'
import { expect, test } from 'bun:test'
import { type PointLight } from '../../src/look.ts'
import { lantern, lampPower } from '../../src/light/lamps.ts'
import { retroLightRows } from '../../src/shaders/retro/light/layout.ts'
import { lighting3D, sunMatrix3D } from '../../src/retro/light/sun.ts'
import { defaultRetroScreen } from '../../src/shaders/screen/screen.ts'
const origin = { x: 0, y: 0, z: 0 }
const lamp: PointLight = lantern(origin, 'none', 1000, 2, [1, 0.5, 0])
function packLights3D(pointLights: PointLight[], focus: typeof origin, time: number, lessMotion = false) {
  return lighting3D({ ...retroDefaults, pointLights, lessMotion }, focus, time).slice(0, retroLightRows.sunProjection.x)
}
test('RST-23 nearest 32 active lights use 128 vectors and break ties by id then input order', () => {
  const lights = Array.from({ length: 33 }, (_, index) => ({ ...lamp, position3D: { ...origin, x: 33 - index } }))
  const packed = packLights3D([{ ...lamp, power: lampPower(0) }, { ...lamp, range: 0 }, ...lights], origin, 0)
  expect(packed.length).toBe(128 * 4)
  expect(Array.from(packed.filter((_, i) => i % 16 === 0))).toEqual(Array.from({ length: 32 }, (_, i) => i + 1))
  const tied = packLights3D(
    [
      { ...lamp, id: 'z' },
      { ...lamp, id: 'a', power: lampPower(3000) },
      { ...lamp, id: 'a', power: lampPower(2000) },
    ],
    origin,
    0,
  )
  expect([tied[7], tied[23], tied[39]]).toEqual([3, 2, 1])
})
test('cone encodes both angles and seeded flicker is replayable and optional', () => {
  const cone = { inner: 0.75, outer: 0.5 }
  const flicker = { amount: 0.4, speed: 2, seed: 7 }
  const sample = (time: number, still = false) =>
    packLights3D([{ ...lamp, axis3D: { x: 0, y: -1, z: 0 }, cone, flicker }], origin, time, still)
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
  expect(lighting3D(retroDefaults, origin)[retroLightRows.sunTintAmbient.w]).toBe(1)
  expect(
    lighting3D({ ...retroDefaults, atmosphere: { ...retroDefaults.atmosphere, ambientStrength: 0 } }, origin)[
      retroLightRows.sunTintAmbient.w
    ],
  ).toBe(0)
  const contactPools = [{ position3D: sun, radius: 2, strength: 0.5 }]
  expect(
    Array.from(
      lighting3D({ ...retroDefaults, contactPools }, origin).slice(
        retroLightRows.contacts.x,
        retroLightRows.contacts.x + 9,
      ),
    ),
  ).toEqual([2, 1, -1, 2, 0.5, 0, 0, 0, 0])
})
test('RST-23 shaft march and temporal resolve fit Vintage texture and vector limits', () => {
  for (const source of [lightShafts, filmTemporal]) {
    const samplers = source.inputs.filter((input) => ['texture', 'depth', 'cube'].includes(input.type))
    const uniforms = source.inputs.filter((input) => !samplers.includes(input))
    expect(samplers.length).toBeLessThanOrEqual(16)
    expect(uniforms.reduce((sum, input) => sum + Number(input.length ?? 1), 0)).toBeLessThanOrEqual(224)
  }
})

test('RST-23 all Vintage fragment programs fit the 224-vector WebGL2 minimum', () => {
  for (const source of [sceneShader, meshShader, splatShader, decal3D, defaultRetroScreen]) {
    const inputs = modeInputs(source, ['RETRO']).filter((input) => !['boneRows', 'priorRows'].includes(input.name))
    const numeric = inputs.filter((input) => !['texture', 'cube', 'depth'].includes(input.type))
    expect(inputs.length - numeric.length).toBeLessThanOrEqual(16)
    if (source !== defaultRetroScreen) {
      const pictures = numeric.filter((input) => input.name === 'lampPictures')
      expect(pictures).toEqual([{ name: 'lampPictures', type: 'vec4', length: 16, feature: 'LAMP_PICTURES' }])
      expect(Number(pictures[0]!.length) * 4 * Float32Array.BYTES_PER_ELEMENT).toBe(256)
    }
    const vectors = numeric.reduce(
      (count, input) => count + Number(input.length ?? 1) * (input.type === 'mat4' ? 4 : 1),
      0,
    )
    if (source !== defaultRetroScreen) expect(vectors).toBeGreaterThanOrEqual(96)
    expect(vectors * 4 * Float32Array.BYTES_PER_ELEMENT).toBeLessThanOrEqual(16_384)
    expect(vectors).toBeLessThanOrEqual(224)
  }
})

test('night changes the sky and sun fill while retaining amber lamp colour', () => {
  const settings = { ...retroDefaults, pointLights: [lamp] }
  const day = lighting3D({ ...settings, atmosphere: air['vintage-day']! }, origin)
  const night = lighting3D({ ...settings, atmosphere: air['vintage-night']! }, origin)
  expect(night.subarray(4, 8)).toEqual(day.subarray(4, 8))
  expect(night[retroLightRows.sunTintAmbient.x]).toBeLessThan(night[retroLightRows.sunTintAmbient.z]!)
  expect(day[retroLightRows.sunTintAmbient.x]).toBeGreaterThan(day[retroLightRows.sunTintAmbient.z]!)
})
