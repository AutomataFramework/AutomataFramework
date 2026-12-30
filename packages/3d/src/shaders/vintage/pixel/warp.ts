import { attribute, mix, varying, vec3 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import type { Row } from '../../shared/records.ts'
import { pixelInput } from './snap.ts'

export function warp(position: Row, { choice, input }: ShaderContext) {
  const coordinates = attribute<'vec2'>('coordinates', 'vec2')
  const perspective = varying(coordinates)
  if (!choice.features.includes(pixelInput.feature)) return perspective
  // Cancel perspective interpolation by carrying clip w alongside the weighted coordinates.
  const weighted = varying(vec3(coordinates.mul(position.w), position.w))
  return mix(perspective, weighted.xy.div(weighted.z.max(1e-6)), (input(pixelInput.name) as Row).w)
}
