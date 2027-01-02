import type { Pair, Row, Triple } from '../../shaders/shared/records.ts'
import {
  Fn,
  Loop,
  distance,
  float,
  instanceIndex,
  ivec3,
  mix,
  packHalf2x16,
  unpackHalf2x16,
  storageTexture3D,
  texture3D,
  texture3DLoad,
  uint,
  uvec3,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { sliceAt, sliceDepth } from '../../shaders/fog/sample.ts'
import { parallelEye } from '../../shaders/shared/view-position.ts'
import type { Grid } from './grid.ts'

// Match the half-float rounding of the former injection texture before mixing history.
const half = (pair: Pair) => unpackHalf2x16(packHalf2x16(pair)) as unknown as Pair

export function blend({ previous, history, reach, prior, orthographic }: Grid, point: Triple, current: Row) {
  const clip = previous.projection.mul(vec4(point, 1)).toVar()
  const uv = clip.xy.div(clip.w.max(0.0001)).mul(vec2(0.5, -0.5)).add(0.5)
  const origin = orthographic ? parallelEye(previous, point) : previous.eye
  const z = sliceAt(distance(point, origin), reach)
  const sample = vec3(uv, z).toVar()
  const inside = sample.x
    .min(sample.y)
    .min(z)
    .greaterThanEqual(0)
    .and(sample.x.max(sample.y).max(z).lessThanEqual(1))
    .and(clip.w.greaterThan(0))
  const rounded = vec4(half(current.xy), half(current.zw))
  return mix(rounded, texture3D(prior, sample, 0), inside.select(history, 0))
}

export function integrate({ width, height, depth, reach, blended, prior, integrated }: Grid) {
  return Fn(() => {
    const index = uint(instanceIndex)
    const transmission = float(1).toVar(),
      sum = vec3(0).toVar(),
      start = float(0).toVar()
    Loop(depth, ({ i }) => {
      const pixel = uvec3(index.mod(width), index.div(width), uint(i))
      const value = texture3DLoad(blended, ivec3(pixel)).toVar()
      storageTexture3D(prior).store(pixel, value)
      const end = sliceDepth(float(i.add(1)).div(depth), reach).toVar()
      const through = value.w.mul(start.sub(end)).exp().toVar()
      sum.addAssign(value.rgb.mul(transmission).mul(through.oneMinus()))
      transmission.mulAssign(through)
      storageTexture3D(integrated).store(pixel, vec4(sum, transmission))
      start.assign(end)
    })
  })()
    .compute(width * height)
    .setName('fog integrate')
}
