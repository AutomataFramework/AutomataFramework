import { attribute, mix, varying, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import { rows, type Pair, type Row, type Scalar, type Triple } from '../shared/records.ts'
import { previousClipTransform } from '../shared/slots.ts'

export const pixelInput = { name: 'pixelGrid', type: 'vec4', feature: 'PIXEL_GRID' } as const
export const geometryInputs = [
  { name: 'vertexGrid', type: 'vec2', feature: 'VERTEX_SNAP' },
  { name: 'affineShare', type: 'f32', feature: 'AFFINE_WARP' },
] as const

export function snap(position: Row, { choice, input }: ShaderContext) {
  const grid = choice.features.includes(pixelInput.feature) ? (input(pixelInput.name) as Row) : undefined
  if (!grid && !choice.features.includes('VERTEX_SNAP')) return position
  const half = (grid ? grid.xy : (input('vertexGrid') as Pair)).max(1).mul(0.5)
  const w = position.w.max(1e-4)
  const cell = position.xy.div(w).add(1).mul(half).round()
  const rounded = cell.div(half).sub(1).mul(w)
  const front = position.w.greaterThan(1e-4)
  const enabled = grid ? grid.z.greaterThan(0).and(front) : front
  return vec4(enabled.select(rounded, position.xy), position.zw)
}

export function warp(
  position: Row,
  { choice, input }: ShaderContext,
  coordinates: Pair = attribute<'vec2'>('coordinates', 'vec2'),
) {
  const perspective = varying(coordinates)
  const legacy = choice.features.includes(pixelInput.feature)
  if (!legacy && !choice.features.includes('AFFINE_WARP')) return perspective
  // Carry clip w with the weighted coordinates to cancel perspective interpolation.
  const weighted = varying(vec3(coordinates.mul(position.w), position.w))
  const share = legacy ? (input(pixelInput.name) as Row).w : (input('affineShare') as Scalar)
  return mix(perspective, weighted.xy.div(weighted.z.max(1e-6)), share)
}

// Round each vertex before interpolation. Rounding a fragment's interpolated world position
// would report stationary pixels inside a moving triangle.
export function snappedVelocity(context: ShaderContext, position: Row, prior: Triple) {
  const matrix = context.choice.features.includes('RETRO')
    ? (context.input('priorView') as Node<'mat4'>)
    : previousClipTransform(rows(context.input, 'draw'))
  const current = varying(position)
  const previous = varying(snap(matrix.mul(vec4(prior, 1)), context))
  const delta = current.xy.div(current.w).sub(previous.xy.div(previous.w.max(0.0001)))
  return vec4(delta.mul(vec2(0.5, -0.5)), 0, 1)
}
