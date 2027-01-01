import { linear } from '../../encode/encode.ts'
import { clipTransform } from '../../shared/slots.ts'
import { retroLightSlots } from '../light/slots.ts'
import { rainEyeTime } from './slots.ts'
import { Discard, Fn, attribute, smoothstep, varying, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { sheltered } from '../light/environment.ts'
import { drawInputs, recordAt, rows, type Row, type Scalar } from '../light/inputs.ts'

export const rainPosition = Fn(([seed, eye, tip]: [Row, Row, Scalar]) => {
  const ground = eye.xz.add(seed.xz.sub(eye.xz.div(18)).fract().sub(0.5).mul(18))
  const phase = seed.y.sub(eye.y.div(10)).sub(eye.w.mul(seed.w.mul(0.21).add(0.858)))
  const height = eye.y.add(phase.fract().sub(0.5).mul(10))
  return vec3(ground.x, height.add(tip.mul(0.15)), ground.y)
})
export const rainOpacity = (tip: Scalar, depth: Scalar) =>
  tip
    .mul(-0.23)
    .add(0.32)
    .mul(smoothstep(0.45, 1.6, depth))
export const buildRetroRain: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: [],
  inputs: drawInputs,
  build({ input, choice }) {
    const draw = rows(input, 'draw'),
      lights = retroLightSlots(rows(input, 'lights'))
    const corner = attribute<'vec3'>('position', 'vec3').xy.mul(0.5)
    const tip = corner.y.add(0.5)
    const world = rainPosition(attribute<'vec4'>('tint', 'vec4'), rainEyeTime(draw), tip)
    const clip = clipTransform(draw).mul(vec4(world, 1))
    const position = clip.add(vec4(corner.x.mul(0.003).mul(clip.w), 0, 0, 0))
    const opacity = varying(rainOpacity(tip, clip.w)),
      place = varying(world)
    return {
      position,
      colour: Fn(() => {
        Discard(sheltered(recordAt(input('environment') as TextureNode), lights.hasEnvironment, place))
        const colour = vec3(0.63, 0.82, 1)
        return choice.features.includes('FILM_LINEAR')
          ? linear(colour.mul(colour), opacity)
          : vec4(0.63, 0.82, 1, opacity)
      })(),
    }
  },
}
