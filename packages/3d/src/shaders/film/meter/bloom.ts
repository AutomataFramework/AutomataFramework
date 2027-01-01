import { parallelEye } from '../../shared/view-position.ts'
import defaults from '../../screen/defaults.json' with { type: 'json' }
import { bloomKey, brightest, type BloomKeys } from '../../screen/bloom-key.ts'
import { Fn, Loop, dot, exp2, float, ivec2, textureLoad, log2, mix, screenUV, vec2, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { sharpen, gradeFilter, type ShaderContext, type ShaderSource } from '@automataframework/core/render'
import type { Pair, Scalar, Triple } from '../../shared/records.ts'
import { frame } from '../../screen/slots.ts'
import { fogReader } from '../../shared/fog.ts'
import { worldPosition } from '../../shared/view-position.ts'
import { filmInput, filmRows, imageAt, pictures, sizeOf } from '../../shared/screen.ts'

export const logLight = (rgb: Triple) => log2(dot(rgb, vec3(0.2126, 0.7152, 0.0722)).max(0.0001))
export const exposure = (mean: Scalar) =>
  exp2(
    float(Math.log2(0.18 * 8))
      .sub(mean.add(3))
      .clamp(-2, 2),
  )

export const filmExposure: ShaderSource = {
  name: 'modern exposure',
  features: [],
  parameters: [],
  inputs: pictures('image'),
  build: ({ input }) => ({
    colour: Fn(() => {
      const sum = float(0).toVar()
      Loop(256, ({ i }) => {
        const uv = vec2(float(i.mod(16)), float(i.div(16)))
          .add(0.5)
          .div(16)
        sum.addAssign(logLight(imageAt(input).sample(uv).level(float(0)).rgb))
      })
      return vec4(exposure(sum.div(256)))
    })(),
  }),
}

function taps(image: TextureNode, uv: Pair) {
  const step = vec2(1).div(sizeOf(image))
  const at = (x: number, y: number) => image.sample(uv.add(step.mul(vec2(x, y)))).level(float(0)).rgb
  return {
    centre: at(0, 0).mul(4),
    corners: (d: number) => at(-d, -d).add(at(d, -d)).add(at(-d, d)).add(at(d, d)),
    sides: () => at(-1, 0).add(at(1, 0)).add(at(0, -1)).add(at(0, 1)),
  }
}
export const downsample = (image: TextureNode, uv: Pair) => {
  const { centre, corners } = taps(image, uv)
  return centre.add(corners(1)).mul(0.125)
}
export function bloomDown(keys: BloomKeys): ShaderSource {
  return {
    name: 'modern bloom down',
    features: ['PREFILTER'],
    parameters: [{ name: 'limit', type: 'f32', default: 1.6 }],
    inputs: pictures('image'),
    build: ({ input, choice }) => ({
      colour: Fn(() => {
        const rgb = downsample(imageAt(input), screenUV).toVar()
        if (!choice.features.includes('PREFILTER')) return vec4(rgb, 1)
        const peak = brightest(rgb)
        const key = bloomKey(rgb, keys.brightness, keys.warmth, peak)
        return vec4(rgb.mul(key).div(peak.div(Number(choice.parameters.limit)).add(1)), 1)
      })(),
    }),
  }
}
export const filmBloomDown: ShaderSource = bloomDown(defaults.bloomKeys.physicalLighting)
export const filmBloomUp: ShaderSource = {
  name: 'modern bloom up',
  features: [],
  parameters: [],
  inputs: pictures('image', 'detail'),
  build({ input }) {
    const { centre, corners, sides } = taps(imageAt(input), screenUV)
    const glow = centre.add(corners(0.5).mul(2)).add(sides()).div(16)
    return { colour: vec4(mix(imageAt(input, 'detail').sample(screenUV).level(float(0)).rgb, glow, 0.84), 1) }
  },
}
function skyFog(context: ShaderContext, film: ReturnType<typeof frame>, detail: Triple) {
  const fog = fogReader(context)
  if (!fog) return detail
  const { input, choice } = context
  const depth = imageAt(input, 'depth').sample(screenUV).level(float(0)).r
  const far = worldPosition(film, screenUV, float(1))
  const eye = choice.features.includes('ORTHOGRAPHIC') ? parallelEye(film, far) : film.eye
  const sky = fog(film, detail, eye, far)
  return depth.greaterThanEqual(1).select(sky, detail)
}

export const filmComposite: ShaderSource = {
  name: 'modern composite',
  features: ['HISTOGRAM', 'DEBAND', 'ORTHOGRAPHIC'],
  parameters: [],
  inputs: [filmInput, ...pictures('image', 'glow', 'meter')],
  build(context) {
    const { input, choice } = context
    const film = frame(input)
    // The resolved exposure is word 64, viewed as a float in the meter texture.
    const offset = choice.features.includes('HISTOGRAM') ? 64 : 0
    const light = textureLoad(imageAt(input, 'meter'), ivec2(offset, 0)).r
    const detail = sharpen(imageAt(input), film.sharpness, screenUV)
    const scene = skyFog(context, film, detail)
    const radiance = scene.add(imageAt(input, 'glow').sample(screenUV).level(float(0)).rgb.mul(film.bloomGain))
    return {
      colour: vec4(
        gradeFilter.tone(
          filmRows(input),
          radiance.mul(film.hasFixedExposure.greaterThan(0).select(1, light)),
          screenUV,
          choice.features.includes('DEBAND'),
        ),
        1,
      ),
    }
  },
}

export function fogComposite(hdr: boolean, linear = false): ShaderSource {
  const source = hdr
    ? filmComposite
    : {
        ...filmComposite,
        name: 'modern LDR composite',
        inputs: [filmInput, ...pictures('image')],
        build(context: ShaderContext) {
          const { input, choice } = context
          const detail = imageAt(input).sample(screenUV).level(float(0)).rgb
          const scene = skyFog(context, frame(input), detail)
          const graded = gradeFilter.tone(filmRows(input), scene, screenUV, choice.features.includes('DEBAND'))
          if (linear && fogReader(context)) return { colour: vec4(graded, 1) }
          // Only the sky needs grading with forward LDR, only surfaces with an LDR backdrop.
          const sky = imageAt(input, 'depth').sample(screenUV).level(float(0)).r.greaterThanEqual(1)
          const colour = linear ? sky.select(detail, graded) : sky.select(graded, detail)
          return { colour: vec4(colour, 1) }
        },
      }
  return {
    ...source,
    get inputs() {
      return [...source.inputs, { name: 'depth', type: 'depth' as const }]
    },
  }
}
