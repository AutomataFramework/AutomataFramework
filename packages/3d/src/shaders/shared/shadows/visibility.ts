import { Fn, If, float, dot, int, ivec2, mix, smoothstep, textureLoad, textureSize, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { Scalar, Triple } from '../records.ts'
import { receiverSlope, sunlight, type ShadowData, type SunFilter } from './filter.ts'

export const shadowDepth = Fn(([depth, cosine]: [Scalar, Scalar]) =>
  depth.sub(0.00015).sub(cosine.mul(cosine).oneMinus().max(0).sqrt().mul(0.0011).div(cosine.max(0.1))),
)

const shadowSamples = (shadow: TextureNode, point: Triple, cosine: Scalar, tile?: Scalar) =>
  Fn(() => {
    const sum = float(0).toVar()
    const size = tile ? ivec2(vec2(tile)) : ivec2(textureSize(shadow, int(0))).toVar()
    const pixel = ivec2(point.xy.mul(vec2(size))).toVar()
    const centre = ivec2(pixel.x, size.y.sub(1).sub(pixel.y))
    const depth = shadowDepth(point.z, cosine)
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        const sample = textureLoad(shadow, centre.add(ivec2(x, y))).r
        sum.addAssign(sample.greaterThanEqual(depth).select(1, 0))
      }
    return sum.div(9)
  })()

type Fitted = {
  sunFilter?: SunFilter | undefined
  normal?: Triple
  width?: Scalar
  projection: Node<'mat4'>
  shadow: TextureNode
  cosine: Scalar
  tile?: Scalar
}
const fitted = ({ projection, shadow, cosine, tile, sunFilter, width, normal }: Fitted, world: Triple) =>
  Fn(() => {
    const point = projection.mul(vec4(world, 1)).xyz.mul(0.5).add(0.5).toVar()
    const visible = float(1).toVar()
    const extent = point.sub(0.5).abs()
    const edge = extent.r.max(extent.g).max(extent.b)
    const fade = smoothstep(0.44, 0.498, edge)
    If(edge.lessThanEqual(0.498), () => {
      const amount =
        sunFilter && tile && width
          ? sunFilter(
              shadow,
              tile,
              vec2(0),
              vec2(point.x, point.y.oneMinus()),
              shadowDepth(point.z, cosine),
              int(width),
              receiverSlope(projection, normal!, 0.25),
            )
          : shadowSamples(shadow, point, cosine, tile)
      visible.assign(mix(amount, float(1), fade))
    })
    return visible
  })()

export function sunVisibility(data: Fitted | ShadowData | undefined, point: Triple, normal: Triple) {
  if (!data) return float(1)
  if ('projection' in data) return fitted(data, point)
  if (data.mode === 'off') return float(1)
  if (data.mode === 'cascades') return sunlight(data, point, normal)
  const { lights, shadows } = data
  return fitted(
    {
      projection: lights.cascadeView(int(0)),
      shadow: shadows!,
      cosine: dot(normal, lights.sunDirection).max(0),
      tile: lights.shadowSize,
      ...(data.sunFilter && { sunFilter: data.sunFilter, normal, width: lights.filterWidth }),
    },
    point,
  )
}
