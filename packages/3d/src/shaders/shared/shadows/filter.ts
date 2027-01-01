import { lampRows } from '../lamps.ts'
import { lightLength, pointLimit } from './layout.ts'
import { physicalLightSlots } from './slots.ts'
import {
  Break,
  Fn,
  If,
  Loop,
  distance,
  dot,
  element,
  float,
  int,
  ivec2,
  mix,
  smoothstep,
  textureLoad,
  textureSize,
  vec2,
  vec4,
} from 'three/tsl'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import type { Node, TextureNode } from 'three/webgpu'
import { rows, type Rows, type Pair, type Scalar, type Triple } from '../records.ts'
import { imageAt } from '../screen.ts'

export { lightLimit } from '../lamps.ts'
export const shadowInputs: readonly ShaderInput[] = [
  {
    name: 'lights',
    type: 'vec4',
    length: { parameter: 'lights', base: lightLength(0), each: lampRows, most: pointLimit },
  },
  { name: 'shadows', type: 'depth' },
] as const
export type SunFilter = (...args: [...Parameters<typeof filtered>, gradient: Pair]) => Scalar

// Light-space depth change per unit of texture uv, including the flipped vertical axis.
export function receiverSlope(view: Node<'mat4'>, normal: Triple, scale: number) {
  const axis = view.mul(vec4(normal, 0)).xyz
  return axis.xy.mul(vec2(-scale, scale)).div(axis.z.abs().max(0.000001).mul(axis.z.lessThan(0).select(-1, 1)))
}
export type ShadowData = {
  sunFilter?: SunFilter | undefined
  mode: 'map' | 'off' | 'cascades'
  orthographic: boolean
  lights: ReturnType<typeof physicalLightSlots>
  shadows: TextureNode | undefined
}
export const shadowData = (
  input: ShaderContext['input'],
  orthographic = false,
  flags: readonly string[] = [],
  read: Rows = rows(input, 'lights'),
  context?: ShaderContext & { sunFilter?: SunFilter },
): ShadowData => ({
  sunFilter: context?.sunFilter,
  mode: flags.includes('SUN_MAP')
    ? 'map'
    : flags.includes('SUN_OFF') || flags.includes('NO_SHADOWS')
      ? 'off'
      : 'cascades',
  orthographic,
  lights: physicalLightSlots(read),
  shadows: flags.includes('NO_SHADOWS') ? undefined : imageAt(input, 'shadows'),
})
type Index = Node<'int'>

function tileOrigin(shadows: TextureNode, size: Scalar, layer: Index) {
  const columns = int(float(textureSize(shadows).x).div(size).max(1)).toVar()
  return vec2(float(layer.mod(columns)), float(layer.div(columns)))
    .mul(size)
    .toVar()
}

// Adjacent bilinear taps share their interior texels. Only the two ends of each axis have fractional weight.
function filtered(shadows: TextureNode, size: Scalar, origin: Pair, uv: Pair, reference: Scalar, width: Index) {
  const first = uv.mul(size).sub(float(width).mul(0.5)).toVar()
  const fraction = first.fract().toVar()
  const weight = (index: Index, part: Scalar) =>
    index.equal(0).select(part.oneMinus(), index.equal(width).select(part, 1))
  const total = float(0).toVar()
  Loop(width.add(1), ({ i: y }) => {
    const row = float(0).toVar()
    const rowOffset = float(y).toVar()
    Loop(width.add(1), ({ i: x }) => {
      const place = first
        .floor()
        .add(vec2(float(x), rowOffset))
        .clamp(vec2(0), vec2(size.sub(1)))
      const depth = textureLoad(shadows, ivec2(place.add(origin))).r
      row.addAssign(depth.greaterThanEqual(reference).select(weight(x, fraction.x), 0))
    })
    total.addAssign(row.mul(weight(y, fraction.y)))
  })
  return total.div(float(width.mul(width)))
}
function cascade({ lights, shadows, sunFilter }: ShadowData, index: Index, point: Triple, normal: Triple) {
  const size = lights.shadowSize,
    width = int(lights.filterWidth)
  const texel = lights.cascadeRadius(index).mul(2).div(size)
  const cosine = dot(normal, lights.sunDirection).clamp(0, 1)
  const slope = cosine.mul(cosine).oneMinus().max(0).sqrt()
  const view = lights.cascadeView(index)
  const clip = view.mul(vec4(point.add(normal.mul(texel.mul(slope).mul(0.85))), 1)).toVar()
  const uv = clip.xy.mul(vec2(0.5, -0.5)).add(0.5)
  const reference = clip.z.sub(float(0.11).div(size)).toVar()
  const origin = tileOrigin(shadows!, size, index)
  return sunFilter
    ? sunFilter(shadows!, size, origin, uv, reference, width, receiverSlope(view, normal, 0.125))
    : filtered(shadows!, size, origin, uv, reference, width)
}
export const sunlight = (data: ShadowData, point: Triple, normal: Triple) =>
  Fn(() => {
    const { lights } = data
    const range = data.orthographic ? float(0) : distance(point, lights.eye)
    const count = int(lights.cascadeCount)
    const result = float(1).toVar()
    Loop(count, ({ i }) => {
      const radius = lights.cascadeRadius(i)
      If(range.lessThan(radius), () => {
        const fade = smoothstep(radius.mul(0.88), radius, range)
        const current = cascade(data, i, point, normal)
        const next = float(1).toVar()
        If(fade.greaterThan(0).and(i.add(1).lessThan(count)), () => {
          next.assign(cascade(data, i.add(1), point, normal))
        })
        result.assign(mix(current, next, fade))
        Break()
      })
    })
    return result
  })()

export const localShadow = (data: ShadowData, delta: Triple, normal: Triple, slot: Index) =>
  !data.shadows
    ? float(1)
    : Fn(() => {
        const { lights, shadows } = data
        const result = float(1).toVar()
        If(slot.greaterThanEqual(0), () => {
          const size = lights.shadowSize,
            step = float(8).div(size)
          const extent = delta.abs()
          const texel = step.mul(2).mul(extent.x.max(extent.y).max(extent.z))
          const ray = delta.add(normal.mul(texel))
          const a = ray.abs()
          const axis = a.x.greaterThanEqual(a.y.max(a.z)).select(int(0), a.y.greaterThan(a.z).select(int(1), int(2)))
          const component = (offset: number) => element(ray as never, axis.add(offset).mod(3)) as unknown as Scalar
          const face = float(axis).mul(2).add(component(0).lessThan(0).select(1, 0))
          const depth = component(0).abs().max(0.031)
          const uv = vec2(component(1), component(2).negate()).mul(0.5).div(depth).add(0.5).toVar()
          const reference = float(0.03)
            .div(depth.sub(texel.mul(0.35)).max(0.03))
            .oneMinus()
            .toVar()
          const tile = vec2(face, float(slot.mod(4))).toVar()
          const layer = int(lights.cascadeCount).add(slot.div(4)).toVar()
          const faceSize = size.div(8)
          const origin = tileOrigin(shadows!, size, layer).add(tile.mul(faceSize)).toVar()
          result.assign(filtered(shadows!, faceSize, origin, uv, reference, int(3)))
        })
        return result
      })()
