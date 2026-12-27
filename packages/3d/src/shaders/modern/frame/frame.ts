import { filmLength } from './layout.ts'
import { clipTransform } from '../../shared/slots.ts'
import { filmSlots, previousClipTransform, type Film } from './slots.ts'
import {
  Fn,
  distance,
  exp,
  float,
  int,
  ivec2,
  mix,
  screenCoordinate,
  textureLoad,
  textureSize,
  vec2,
  vec4,
} from 'three/tsl'
import type { TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import { rows, type Rows, type Pair, type Scalar, type Triple } from '../../shared/records.ts'

export const filmInput: ShaderInput = { name: 'film', type: 'vec4', length: filmLength }
export const pictures = (...names: string[]): ShaderInput[] => names.map((name) => ({ name, type: 'texture' }))
export const imageAt = (input: ShaderContext['input'], name = 'image') => input(name) as TextureNode
export const filmRows = (input: ShaderContext['input']) => input('film') as unknown as UniformArrayNode<'vec4'>
export const frame = (input: ShaderContext['input']) => filmSlots(rows(input, 'film'))
export const sizeOf = (image: TextureNode) => vec2(textureSize(image, int(0)))
export const pixelAt = (image: TextureNode) => textureLoad(image, ivec2(screenCoordinate.xy))
export const onScreen = (uv: Pair) => uv.x.min(uv.y).greaterThanEqual(0).and(uv.x.max(uv.y).lessThanEqual(1))

export { worldPosition } from '../../shared/view-position.ts'
export const heightFog = (film: Film, rgb: Triple, eye: Triple, point: Triple, direct?: Triple) =>
  Fn(() => {
    const h = point.y.sub(eye.y).mul(film.fogFalloff).clamp(-40, 40)
    // The horizontal limit avoids subtractive cancellation.
    const integral = h
      .abs()
      .lessThan(0.001)
      .select(float(1).sub(h.mul(0.5)), exp(h.negate()).oneMinus().div(h))
    const optical = film.fogDensity
      .mul(distance(point, eye))
      .mul(exp(eye.y.negate().mul(film.fogFalloff).clamp(-40, 40)))
      .mul(integral)
    const transmission = exp(optical.negate())
    if (direct) {
      const shaded = rgb.toVar()
      direct.mulAssign(transmission)
      return mix(film.fogColour, shaded, transmission)
    }
    return mix(film.fogColour, rgb, transmission)
  })()

const stable = (value: Scalar) => value.abs().lessThan(0.000001).select(0, value)
export const velocity = (draw: Rows, film: Film, world: Triple, prior: Triple, orthographic = false) =>
  Fn(() => {
    const now = clipTransform(draw).mul(vec4(world, 1))
    const last = previousClipTransform(draw).mul(vec4(prior, 1))
    if (orthographic) return now.xy.sub(film.jitter).sub(last.xy).mul(vec2(0.5, -0.5))
    const delta = now.xy
      .div(now.w)
      .sub(film.jitter)
      .sub(last.xy.div(last.w.max(0.0001)))
    return vec2(stable(delta.x), stable(delta.y)).mul(vec2(0.5, -0.5))
  })()
