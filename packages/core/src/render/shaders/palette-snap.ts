import { Fn, If, Loop, dot, float, screenUV, vec3, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderSource } from '../contract/types.ts'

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

export function paletteShader(count: number): ShaderSource {
  return {
    name: 'palette snap',
    features: [],
    parameters: [],
    inputs: [
      { name: 'picture', type: 'texture' },
      { name: 'swatches', type: 'vec4', length: count },
    ],
    build({ input }) {
      const picture = input('picture') as TextureNode
      const swatches = input('swatches') as unknown as UniformArrayNode<'vec4'>
      const colour = Fn(() => {
        const sample = picture.sample(screenUV).toVar()
        const target = lab(sample.rgb).toVar()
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
        return vec4(rgb.div(255), sample.a)
      })()
      return { colour }
    },
  }
}
export const paletteSnap: ShaderSource = paletteShader(16)
