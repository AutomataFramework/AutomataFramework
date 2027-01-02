import { attribute, Discard, float, Fn, length, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { recordAt, type Row, type Scalar } from '../../shared/records.ts'
import { sheltered } from '../../shared/shelter/roof.ts'

export const precipitation: ShaderSource = {
  name: 'weather sheets',
  parameters: [],
  features: ['RAIN', 'SPINDRIFT'],
  inputs: [
    { name: 'clip', type: 'mat4' },
    { name: 'eye', type: 'vec4' },
    { name: 'roofs', type: 'texture' },
  ],
  build({ input, choice, globals }) {
    const rain = choice.features.includes('RAIN')
    const low = choice.features.includes('SPINDRIFT')
    const seed = attribute<'vec4'>('tint', 'vec4')
    const corner = attribute<'vec3'>('position', 'vec3').xy
    const eye = input('eye') as Row
    const weather = globals('surfaceRain') as Row
    const strength = globals(rain ? 'rainStrength' : 'snowStrength') as Scalar
    const drift = weather.zw.mul(low ? 35 : rain ? 4 : 12)
    const speed = seed.w.mul(0.4).add(0.8)
    const centre = seed.xz.mul(14).add(drift.mul(speed))
    const ground = centre.sub(eye.xz).div(14).fract().sub(0.5).mul(14).add(eye.xz)
    const phase = seed.y.sub(eye.y.div(7)).sub(weather.y.mul(speed).mul(rain ? 1.25 : 0.15))
    const y = low ? seed.y.pow(3).mul(0.27).add(0.025) : eye.y.add(phase.fract().sub(0.5).mul(7))
    const place = vec3(ground.x, y, ground.y)
    const clip = (input('clip') as Node<'mat4'>).mul(vec4(place, 1))
    const size = rain ? vec2(0.004, 0.11) : low ? vec2(0.017, 0.007) : vec2(0.011, 0.019)
    const position = clip.add(vec4(corner.mul(size).mul(speed), 0, 0))
    const uv = varying(corner)
    const opacity = varying(smoothstep(0.45, 1.6, clip.w).mul(smoothstep(5, 7, clip.w).oneMinus()))
    const world = varying(place)
    return {
      position,
      colour: Fn(() => {
        Discard(sheltered(recordAt(input('roofs') as TextureNode), float(1), world))
        const edge = smoothstep(0.3, 1, length(uv)).oneMinus()
        const colour = rain ? vec3(0.58, 0.78, 1) : vec3(0.93, 0.97, 1)
        return vec4(
          colour,
          opacity
            .mul(edge)
            .mul(strength)
            .mul(rain ? 0.5 : 0.92),
        )
      })(),
    }
  },
}
