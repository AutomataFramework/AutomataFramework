import { vec3 } from 'three/tsl'
import type { Emitter } from '@automataframework/core'
import type { Triple } from '../../shaders/shared/records.ts'

export type Effects = NonNullable<Emitter['gpu']>

export function pull(point: Triple, gravity: number, pulls: Effects['pulls']) {
  const acceleration = vec3(0, gravity, 0).toVar()
  for (const { position3D, radius, strength } of pulls ?? []) {
    const delta = vec3(...position3D).sub(point)
    const distance = delta.length().max(0.001)
    const weight = distance.div(radius).clamp().oneMinus()
    acceleration.addAssign(delta.mul(weight.mul(weight).mul(strength).div(distance)))
  }
  return acceleration
}
