import { Fn, dot, float, length, vec3, vec4 } from 'three/tsl'
import type { Row, Scalar, Triple } from '../shared/records.ts'

// Four colour attachments must suffice on WebGL2. Each half float holds an exact
// integer through 2048. Keep the normal bytes and split six bits of sun per channel
// between their high bits and the last component, whose zero still means unlit.
export function packLight(normal: Triple, rough: Scalar, direct: Triple, colour: Triple) {
  const bytes = normal.mul(0.5).add(0.5).clamp(0, 1).mul(255).round()
  const share = direct
    .div(colour.max(vec3(0.000001)))
    .clamp(0, 1)
    .mul(63)
    .round()
  const low = dot(share.mod(8), vec3(1, 8, 64))
  return vec4(bytes.add(share.div(8).floor().mul(256)), rough.greaterThan(0).select(low.add(1), 0))
}

// Keep the four-target limit. Contact shadows occupy the high bits of the
// normal channels and all of alpha, leaving two low bits per normal byte.
export function reflectionSurface(normal: Triple, rough: Scalar, metal: Scalar, direct?: Triple, colour?: Triple) {
  const finish = rough.clamp(0, 1).mul(30).round().add(metal.greaterThanEqual(0.5).select(32, 0)).add(1)
  // Even ranges give both normal formats an exact midpoint for flat surfaces.
  const channels = normal.mul(0.5).add(0.5).clamp(0, 1)
  if (!direct) return vec4(channels.mul(254).round().div(255), rough.greaterThan(0).select(finish.div(255), 0))
  const packed = packLight(normal, rough, direct, colour!)
  const share = packed.xyz.div(256).floor().mul(256)
  const quant = channels.mul(62).round()
  const bits = finish
    .div(vec3(1, 4, 16))
    .floor()
    .mod(4)
  return vec4(share.add(quant.mul(4).add(bits)), packed.w)
}

export const unitDirection = (axis: Triple) => axis.div(length(axis).max(0.000001))

export type Finish = { rough: Scalar; metal: Scalar }

export const retroNormal = (features: readonly string[], axis: Triple, colour: Row, share?: Triple, finish?: Finish) =>
  Fn(() => {
    // The MRT can read this attachment first. Evaluate lighting before reading its normal and sun share.
    colour.toVar()
    const direction = unitDirection(axis)
    const rough = float(features.includes('UNLIT') ? 0 : 1)
    if (features.includes('REFLECTIVE'))
      return reflectionSurface(direction, finish?.rough ?? rough, finish?.metal ?? float(0), share, vec3(1))
    return share ? packLight(direction, rough, share, vec3(1)) : vec4(direction.mul(0.5).add(0.5), rough)
  })()

export function reflectionNormal(surface: Row, contact: boolean) {
  return contact ? surface.xyz.mod(256).div(4).floor().div(62) : surface.xyz.mul(255).round().div(254)
}

export function readFinish(surface: Row, contact: boolean) {
  const code = contact ? dot(surface.xyz.mod(4), vec3(1, 4, 16)) : surface.w.mul(255).round()
  const value = code.sub(1).max(0)
  return {
    rough: surface.w.greaterThan(0).and(code.greaterThan(0)).select(value.mod(32).div(30), float(1)),
    metal: value.greaterThanEqual(32),
  }
}

export function sunShare(surface: Row) {
  const low = surface.w
    .sub(1)
    .div(vec3(1, 8, 64))
    .floor()
    .mod(8)
  return surface.xyz.div(256).floor().mul(8).add(low).div(63)
}
