import { probeOffsets, probeRows } from '../../shaders/modern/figures/layout.ts'
import type { Vector3D } from '@automataframework/core'
import { readLightField, type LightField } from '../../index.ts'
/**
 * Prepares an irradiance volume with four or nine harmonic coefficients.
 * @param source - Encoded or decoded lighting field.
 * @param count - Coefficients per channel.
 */
export function irradianceVolume(source: Uint8Array | LightField, count: 4 | 9) {
  const full = source instanceof Uint8Array ? readLightField(source) : source
  const field = full.indirectCoefficients ? { ...full, coefficients: full.indirectCoefficients } : full
  if (count === 9) return field
  const coefficients = new Float32Array((field.coefficients.length / 27) * 12)
  for (let i = 0; i < coefficients.length; i += 12)
    coefficients.set(field.coefficients.subarray((i / 12) * 27, (i / 12) * 27 + 12), i)
  return { ...field, coefficients, ...(field.indirectCoefficients && { indirectCoefficients: coefficients }) }
}
export function probeBinding3D(field?: LightField) {
  const count = field && field.coefficients.length === field.positions3D.length * field.sunKeys.length * 12 ? 4 : 9
  return (root: Vector3D, data: Float32Array) => {
    for (const offset of probeOffsets) data.fill(0, offset, offset + 3)
    if (!field) {
      data.set([4, 4, 4], probeRows.constant.x)
      return
    }
    const nearest = field.positions3D
      .map(({ x, y, z }, index) => ({ index, distance: (x - root.x) ** 2 + (y - root.y) ** 2 + (z - root.z) ** 2 }))
      .toSorted((a, b) => a.distance - b.distance)
      .slice(0, 8)
    const weights = nearest.map((point) => 1 / Math.max(1e-12, point.distance))
    const sum = weights.reduce((a, b) => a + b, 0)
    const key = Math.max(0, field.sunKeys.indexOf('day'))
    for (const [i, { index }] of nearest.entries()) {
      const start = (index * field.sunKeys.length + key) * count * 3
      for (const [coefficient, offset] of probeOffsets.slice(0, count).entries())
        for (let channel = 0; channel < 3; channel++) {
          const address = offset + channel
          data[address] = data[address]! + (field.coefficients[start + coefficient * 3 + channel]! * weights[i]!) / sum
        }
    }
  }
}
// Squared Lanczos weights sinc²(band / 3) suppress ringing near openings while preserving DC.
/**
 * Attenuates higher harmonic bands to reduce ringing near openings.
 * @param field - Harmonic samples to filter.
 */
export function windowedIrradiance(field: LightField) {
  const first = 27 / (4 * Math.PI ** 2)
  const coefficients = (field.indirectCoefficients ?? field.coefficients).map(
    (v, i) => v * (i % 27 < 3 ? 1 : i % 27 < 12 ? first : first / 4),
  )
  return { ...field, coefficients, ...(field.indirectCoefficients && { indirectCoefficients: coefficients }) }
}
