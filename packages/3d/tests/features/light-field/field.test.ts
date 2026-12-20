import { expect, test } from 'bun:test'
import { irradianceAt3D, type LightField3D } from '../../../src/scene.ts'

test('RST-20 a subnormal squared distance samples the probe without overflow', () => {
  const origin = { x: 0, y: 0, z: 0 }
  const field: LightField3D = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [origin, { ...origin, x: 1 }],
    coefficients: new Float32Array(54),
    sky: new Uint8Array(1),
    bentNormals: new Int8Array(2),
  }
  field.coefficients.set([1, 2, 3])
  const normal = { ...origin, y: 1 }
  const exact = irradianceAt3D(field, origin, normal)
  expect(exact.every(Number.isFinite)).toBe(true)
  expect(irradianceAt3D(field, { ...origin, x: 1e-160 }, normal)).toEqual(exact)
})
