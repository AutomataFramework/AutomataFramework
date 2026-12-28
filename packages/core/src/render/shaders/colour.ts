import { Fn, If, screenCoordinate, dot, exp2, float, fract, log2, mat3, mix, sin, sqrt, vec2, vec3 } from 'three/tsl'
import type { Node, UniformArrayNode } from 'three/webgpu'

type Rows = [Node<'vec4'>, Node<'vec4'>, Node<'vec4'>, Node<'vec4'>, Node<'vec4'>]
/**
 * Turns light into a display colour: the grade, the tone curve, the vignette and the grain. `film` is five rows of
 * four numbers: exposure, brilliance, contrast, highlights | shadows, whites, blacks, temperature | tint, vibrance,
 * saturation, lift | 1 / gamma, gain, vignette, grain | curve, time, sharpness, 0. The curve is 1 for AgX, 0 for ACES
 * and below 0 for none.
 * @param film - Display transform settings.
 * @param light - Linear light input.
 * @param uv - Texture coordinates.
 * @param deband - Whether to reduce visible colour bands.
 * @param curveOnly - Leave grading to a later screen pass.
 */
export const tone = (
  film: UniformArrayNode<'vec4'>,
  light: Node<'vec3'>,
  uv: Node<'vec2'>,
  deband = false,
  curveOnly = false,
) =>
  Fn(() => {
    const [first, second, third, fourth, fifth] = [0, 1, 2, 3, 4].map((index) => film.element(index)) as unknown as Rows
    const luminance = vec3(0.2126, 0.7152, 0.0722)
    const colour = light.mul(first.x).max(vec3(0)).toVar()
    const warmth = second.w.mul(0.36)
    colour.mulAssign(vec3(warmth.add(1), third.x.mul(-0.28).add(1), float(1).sub(warmth)))

    if (!curveOnly) {
      const bright = dot(colour, luminance)
      const middle = bright.div(bright.add(0.18)).toVar()
      const dark = middle.oneMinus()
      const detail = first.y.mul(float(0.68).sub(middle)).mul(1.8)
      const levels = second.y.mul(middle).mul(middle).add(second.z.mul(dark).mul(dark))
      colour.mulAssign(exp2(detail.add(mix(second.x, first.w, middle)).add(levels)))
      colour.assign(colour.add(third.w).max(vec3(0)).pow(vec3(fourth.x)).mul(fourth.y))
    }
    If(fifth.x.greaterThan(0.5), () => {
      const inset = mat3(vec3(0.842, 0.042, 0.042), vec3(0.078, 0.879, 0.078), vec3(0.079, 0.079, 0.88)).mul(colour)
      const step = log2(inset.max(vec3(0.00002)))
        .add(12.47)
        .div(16.5)
        .clamp(0, 1)
        .toVar()
      const square = step.mul(step).toVar()
      const fourthPower = square.mul(square).toVar()
      const curve = fourthPower
        .mul(square)
        .mul(15.5)
        .sub(fourthPower.mul(step).mul(40.14))
        .add(fourthPower.mul(31.96))
        .sub(square.mul(step).mul(6.868))
        .add(square.mul(0.4298))
        .add(step.mul(0.1191))
        .sub(0.00232)
      colour.assign(
        mat3(vec3(1.197, -0.052, -0.052), vec3(-0.098, 1.151, -0.098), vec3(-0.099, -0.099, 1.15)).mul(curve),
      )
    }).ElseIf(fifth.x.greaterThanEqual(0), () => {
      const top = colour.mul(colour.mul(2.51).add(0.03))
      const bottom = colour.mul(colour.mul(2.43).add(0.59)).add(0.14)
      colour.assign(sqrt(top.div(bottom).clamp(0, 1)))
    })

    if (curveOnly) return colour
    colour.assign(colour.sub(0.5).mul(first.z.add(1)).add(0.5))
    const grey = dot(colour, luminance).toVar()
    const chroma = colour.r.max(colour.g).max(colour.b).sub(colour.r.min(colour.g).min(colour.b))
    const saturation = third.z.add(1).mul(third.y.mul(chroma.min(1).oneMinus()).add(1))
    colour.assign(mix(vec3(grey), colour, saturation))
    const edge = uv.sub(0.5)
    const noise = fract(sin(dot(uv, vec2(1931.7, 537.8)).add(fifth.y)).mul(32768)).sub(0.5)
    const vignette = fourth.z.mul(dot(edge, edge)).mul(1.8).oneMinus()
    const graded = colour.mul(vignette).add(noise.mul(fourth.w).mul(0.12))
    if (!deband) return graded.clamp(0, 1)
    // A fixed threshold within one 8-bit step, independent of the animated film grain.
    const pixel = screenCoordinate.xy.floor()
    const threshold = fract(dot(pixel, vec2(0.754877666, 0.569840296))).sub(0.5)
    return graded.add(threshold.div(255)).clamp(0, 1)
  })()
