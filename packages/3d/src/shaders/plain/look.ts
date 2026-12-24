import { Fn, ivec2, screenCoordinate, textureLoad, uint, uvec3, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'

/** The plain look: each colour times the light in its alpha, in whole numbers. */
export const plainLook: ShaderSource = {
  name: 'plain look',
  features: [],
  parameters: [],
  inputs: [{ name: 'colour', type: 'texture' }],
  build: ({ input }) => ({
    colour: Fn(() => {
      const texel = textureLoad(input('colour') as TextureNode, ivec2(screenCoordinate.xy))
        .mul(255)
        .round()
      const lit = uvec3(texel.rgb).mul(uint(texel.a)).add(uvec3(127)).div(uvec3(255))
      return vec4(vec3(lit).div(255), 1)
    })(),
  }),
}
