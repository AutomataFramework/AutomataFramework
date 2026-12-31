// Low graphics draws straight to the screen, with no pass that turns bright light into colour. A shader is not told
// which kind of picture it draws to, so this looks at the picture itself.
import { UnsignedByteType } from 'three/webgpu'
import type { Node } from 'three/webgpu'
import { Fn, dot, mix, vec3 } from 'three/tsl'

type Target = { texture: { type: number } | null } | null
export const finish = (light: Node<'vec3'>): Node<'vec3'> =>
  Fn((_: unknown, builder: { renderer: { getRenderTarget(): Target } }) => {
    const target = builder.renderer.getRenderTarget()
    if (target?.texture && target.texture.type !== UnsignedByteType) return light
    const shown = light.mul(1.1)
    const curved = shown
      .div(shown.add(1))
      .mul(1.18)
      .clamp(0, 1)
      .pow(vec3(1 / 2.2))
    return mix(vec3(dot(curved, vec3(0.3, 0.6, 0.1))), curved, 1.28)
  })() as unknown as Node<'vec3'>
