import { Fn, int, sqrt, textureSize, vec2, vec3 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'

/**
 * Reads a picture and lifts its fine detail by the contrast around each pixel, with no ring at a hard edge.
 * @param picture - Image to sharpen.
 * @param strength - Amount of sharpening.
 * @param uv - Sampling coordinates.
 * @param clampUV - Restrict each sample to the active part of a padded picture.
 */
export const sharpen = (
  picture: TextureNode,
  strength: Node<'float'>,
  uv: Node<'vec2'>,
  clampUV = (point: Node<'vec2'>) => point,
) =>
  Fn(() => {
    const step = vec2(1)
      .div(vec2(textureSize(picture, int(0))))
      .toVar()
    const at = (x: number, y: number) =>
      picture
        .sample(clampUV(uv.add(step.mul(vec2(x, y)))))
        .level(int(0))
        .rgb.toVar()
    const [centre, left, right, top, bottom] = [at(0, 0), at(-1, 0), at(1, 0), at(0, -1), at(0, 1)]
    const least = centre.min(left.min(right).min(top.min(bottom)))
    const most = centre.max(left.max(right).max(top.max(bottom)))
    const weight = strength
      .mul(-0.18)
      .mul(sqrt(least.div(most.max(vec3(0.0001)))))
      .toVar()
    const sum = left.add(right).add(top).add(bottom)
    return centre.add(weight.mul(sum)).div(weight.mul(4).add(1)).max(vec3(0))
  })()
