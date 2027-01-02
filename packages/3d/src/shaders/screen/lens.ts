import { chromaticAberration as separateChannels } from 'three/addons/tsl/display/ChromaticAberrationNode.js'
import { lensflare } from 'three/addons/tsl/display/LensflareNode.js'
import { float, vec2, vec4, screenCoordinate, dot, fract } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'

const picture = { name: 'picture', type: 'texture' } as const
const lens = {
  features: [],
  parameters: [],
  inputs: [picture, { name: 'strength', type: 'f32' }],
} as const

export const chromaticAberration: ShaderSource = {
  ...lens,
  name: 'chromatic aberration',
  build({ input }) {
    return { colour: separateChannels(input('picture'), input('strength'), vec2(0.5)) }
  },
}

export const lensFlare: ShaderSource = {
  ...lens,
  name: 'lens flare',
  build({ input }) {
    const image = input('picture') as TextureNode
    const ghosts = lensflare(image, { threshold: float(0.65) })
    const colour = vec4(image.rgb.add(ghosts.getTextureNode().rgb.mul(input('strength') as Node<'float'>)), image.a)
    colour.addEventListener('dispose', () => ghosts.dispose())
    return { colour }
  },
}

export const strongDeband: ShaderSource = {
  name: 'strong deband',
  features: [],
  parameters: [],
  inputs: [picture],
  build({ input }) {
    const image = input('picture') as TextureNode
    // A second, decorrelated threshold breaks up bands left after the grade's one-step dither.
    const threshold = fract(dot(screenCoordinate.xy.floor(), vec2(0.569840296, 0.754877666))).sub(0.5)
    return { colour: vec4(image.rgb.add(threshold.mul(2 / 255)), image.a) }
  },
}
