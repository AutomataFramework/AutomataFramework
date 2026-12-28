import { Fn, If, Loop, dot, float, screenCoordinate, screenUV, vec2, vec3, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderNode } from '../contract/types.ts'
import { bayerThreshold } from './bayer.ts'

const channel = (value: Node<'float'>) =>
  value.lessThanEqual(0.04045).select(value.div(12.92), value.add(0.055).div(1.055).pow(2.4))
function lab(rgb: Node<'vec3'>) {
  const linear = vec3(channel(rgb.r), channel(rgb.g), channel(rgb.b)).toVar()
  const cones = vec3(
    dot(linear, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
    dot(linear, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(linear, vec3(0.0883024619, 0.2817188376, 0.6299787005)),
  )
    .pow(vec3(1 / 3))
    .toVar()
  return vec3(
    dot(cones, vec3(0.2104542553, 0.793617785, -0.0040720468)),
    dot(cones, vec3(1.9779984951, -2.428592205, 0.4505937099)),
    dot(cones, vec3(0.0259040371, 0.7827717662, -0.808675766)),
  )
}

export function nearestSwatch(shade: Node<'vec3'>, values: ShaderNode, count: number) {
  const swatches = values as unknown as UniformArrayNode<'vec4'>
  const target = lab(shade).toVar()
  const best = float(100).toVar()
  const chosen = float(0).toVar()
  Loop(count, ({ i }) => {
    const swatch = swatches.element(i) as unknown as Node<'vec4'>
    const delta = target.sub(swatch.xyz)
    const distance = dot(delta, delta)
    If(distance.lessThan(best), () => {
      best.assign(distance)
      chosen.assign(swatch.w)
    })
  })
  // A float stores the 24 display bits exactly.
  const rgb = vec3(chosen.div(65536).floor(), chosen.div(256).floor().mod(256), chosen.mod(256))
  return rgb.div(255)
}

export function snapColour(count: number, { input, choice: { features } }: ShaderContext) {
  const colour = Fn(() => {
    const sample = (input('picture') as TextureNode).sample(screenUV).toVar()
    let shade = sample.rgb
    if (features.includes('DITHER')) {
      const offset = bayerThreshold(screenCoordinate.xy).sub(0.5)
      shade = shade.add(offset.mul(input('strength') as Node<'float'>)).clamp()
    }
    if (!features.includes('TABLE')) return vec4(nearestSwatch(shade, input('swatches'), count), sample.a)
    const cell = shade.mul(64).floor().min(63).toVar()
    const tile = vec2(cell.b.mod(8), cell.b.div(8).floor())
    const uv = tile.mul(64).add(cell.rg).add(0.5).div(512)
    return vec4((input('table') as TextureNode).sample(uv).level(float(0)).rgb, sample.a)
  })()
  return { colour }
}
