import { display, linear } from '../../encode/encode.ts'
import { packLight, reflectionSurface } from '../../screen/sun.ts'
import { parallelEye } from '../../shared/view-position.ts'
import { clipTransform } from '../../shared/slots.ts'
import { drawEye } from '../frame/slots.ts'
import { float, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { gradeFilter, type ShaderContext, type ShaderInput } from '@automataframework/core/render'
import type { Scalar, Triple } from '../../shared/records.ts'
import { filmInput, filmRows, heightFog, fogReader, pictures, velocity } from '../frame/frame.ts'
import { shadowInputs } from '../shadow/filter.ts'
import type { Lighting } from '../lighting/light.ts'

export const forwardInputs: readonly ShaderInput[] = [
  { name: 'draw', type: 'vec4', length: 32 },
  filmInput,
  ...shadowInputs,
  { name: 'sky', type: 'cube' },
  ...pictures('grid'),
  { name: 'lightView', type: 'mat4', feature: 'DEPTH_ONLY' },
] as const
export const shadowResult = (position: Node<'vec4'>) => ({
  position,
  colour: vec4(0),
  polygonOffset: { factor: 1, units: 1 },
})
export { lightLimit } from '../shadow/filter.ts'
export const projection = (context: ShaderContext, data: Lighting) =>
  context.choice.features.includes('DEPTH_ONLY')
    ? (context.input('lightView') as Node<'mat4'>)
    : clipTransform(data.draw)

type Fragment = {
  metal?: Scalar
  colour: Triple
  alpha: Scalar
  normal: Triple
  rough: Scalar
  point: Triple
  prior: Triple
}
export function surfaceResult(context: ShaderContext, data: Lighting, fragment: Fragment) {
  const { draw, film } = data
  const { colour: light, alpha, normal, rough, point, prior } = fragment
  const eye = data.orthographic ? parallelEye(film, point) : drawEye(draw)
  const fogged = (fogReader(context) ?? heightFog)(film, light, eye, point, data.direct)
  const surface = context.choice.features.includes('REFLECTIVE')
    ? reflectionSurface(normal, rough, fragment.metal ?? float(0), data.direct, fogged)
    : undefined
  if (!context.choice.features.includes('HDR')) {
    const clip = clipTransform(draw).mul(vec4(point, 1))
    const uv = clip.xy.div(clip.w).mul(0.5).add(0.5)
    const deband = context.choice.features.includes('DEBAND')
    const grade = (value: Triple) => gradeFilter.tone(filmRows(context.input), value, uv, deband)
    const colour = display(fogged, alpha, grade)
    const motion = context.choice.features.includes('SCREEN_VELOCITY')
      ? { velocity: vec4(velocity(draw, film, point, prior, data.orthographic), 0, 1) }
      : undefined
    if (!context.choice.features.includes('SCREEN_NORMAL')) return motion ? { colour, outputs: motion } : { colour }
    // On a display target the removable sunlight is the difference after tone mapping.
    const direct = data.direct && colour.rgb.sub(grade(fogged.sub(data.direct).max(0)))
    const packed = direct
      ? surface
        ? reflectionSurface(normal, rough, fragment.metal ?? float(0), direct, colour.rgb)
        : packLight(normal, rough, direct, colour.rgb)
      : (surface ?? vec4(normal.mul(0.5).add(0.5), rough))
    return { colour, outputs: { ...motion, normal: packed } }
  }
  return {
    colour: linear(fogged, alpha),
    outputs: {
      // An out-of-view history coordinate excludes this pixel from temporal anti-aliasing.
      velocity: context.choice.features.includes('UNLIT')
        ? vec4(2, 2, 0, 1)
        : vec4(velocity(draw, film, point, prior, data.orthographic), 0, 1),
      normal:
        surface ??
        (data.direct ? packLight(normal, rough, data.direct, fogged) : vec4(normal.mul(0.5).add(0.5), rough)),
    },
  }
}
