import { probeOffsets, probeRows } from '../../uniform-layout/probes.ts'
import type { Vector3D } from '@automataframework/core'
import { readLightField, type LightField } from '../../light/field.ts'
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
function nearbyProbes(field: LightField) {
  const { positions3D, coefficients, sunKeys } = field
  const count = coefficients.length === positions3D.length * sunKeys.length * 12 ? 4 : 9
  const key = Math.max(0, sunKeys.indexOf('day'))
  const size = Math.min(8, positions3D.length)
  const indices = new Uint32Array(size)
  const distances = new Float64Array(size)
  const start = (slot: number) => (indices[slot]! * sunKeys.length + key) * count * 3
  function select(root: Vector3D) {
    distances.fill(Infinity)
    for (let index = 0; index < positions3D.length; index++) {
      const { x, y, z } = positions3D[index]!
      const distance = (x - root.x) ** 2 + (y - root.y) ** 2 + (z - root.z) ** 2
      if (distance >= distances[size - 1]!) continue
      let slot = size - 1
      while (slot > 0 && distance < distances[slot - 1]!) {
        indices[slot] = indices[slot - 1]!
        distances[slot] = distances[slot - 1]!
        slot--
      }
      indices[slot] = index
      distances[slot] = distance
    }
  }
  return { select, start, indices, distances, count, size }
}

export function probeBinding3D(field?: LightField) {
  const probes = field && nearbyProbes(field)
  return (root: Vector3D, data: Float32Array) => {
    for (const offset of probeOffsets) data.fill(0, offset, offset + 3)
    if (!field || !probes) {
      data.fill(4, probeRows.constant.x, probeRows.constant.x + 3)
      return
    }
    probes.select(root)
    const { distances, size, count } = probes
    let sum = 0
    for (let slot = 0; slot < size; slot++) {
      const weight = 1 / Math.max(1e-12, distances[slot]!)
      distances[slot] = weight
      sum += weight
    }
    for (let slot = 0; slot < size; slot++) {
      const start = probes.start(slot)
      for (let coefficient = 0; coefficient < count; coefficient++)
        for (let channel = 0; channel < 3; channel++) {
          const address = probeOffsets[coefficient]! + channel
          data[address] =
            data[address]! + (field.coefficients[start + coefficient * 3 + channel]! * distances[slot]!) / sum
        }
    }
  }
}

export function fogProbes(field: LightField | undefined) {
  if (!field?.positions3D.length) return
  const probes = nearbyProbes(field)
  const rows = new Float32Array(probes.size * 8)
  const update = (eye: Vector3D) => {
    probes.select(eye)
    for (let slot = 0; slot < probes.size; slot++) {
      const { x, y, z } = field.positions3D[probes.indices[slot]!]!
      const offset = slot * 8
      rows[offset] = x
      rows[offset + 1] = y
      rows[offset + 2] = z
      const start = probes.start(slot)
      for (let channel = 0; channel < 3; channel++)
        rows[offset + 4 + channel] = field.coefficients[start + channel]! * 0.282095
    }
  }
  return { rows, update }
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
