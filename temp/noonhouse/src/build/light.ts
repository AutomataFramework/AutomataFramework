import type { LightField } from '@automataframework/3d'
import { hall } from '../rules/plan.ts'

/**
 * Keeps enough of the baked light for furniture. The look searches every sample for every corner of every mesh when
 * the game opens, so each sample left out makes the start shorter.
 */
export function thinLight(field: LightField, apart = 1.3): LightField {
  const kept: number[] = []
  for (const [index, { x, y, z }] of field.positions3D.entries()) {
    if (x < hall.west && z > -5) continue
    const clear = kept.every((other) => {
      const near = field.positions3D[other]!
      return (near.x - x) ** 2 + (near.y - y) ** 2 + (near.z - z) ** 2 > apart ** 2
    })
    if (clear) kept.push(index)
  }
  const size = field.coefficients.length / field.positions3D.length
  const thin = (all: Float32Array) => {
    const next = new Float32Array(kept.length * size)
    for (const [place, index] of kept.entries()) next.set(all.subarray(index * size, (index + 1) * size), place * size)
    return next
  }
  return {
    ...field,
    positions3D: kept.map((index) => field.positions3D[index]!),
    coefficients: thin(field.coefficients),
    ...(field.indirectCoefficients && {
      indirectCoefficients: thin(field.indirectCoefficients),
    }),
  }
}
