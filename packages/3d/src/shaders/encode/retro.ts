import type { fogReader } from '../shared/fog.ts'
import { Fn, length, mix, smoothstep, vec3, vec4 } from 'three/tsl'
import { shoulder } from '../shared/curves.ts'
import { display, linear } from './encode.ts'
import type { Row, Scalar, Triple } from '../shared/records.ts'

export function encodeRetro(
  data: { linear: boolean; fog: ReturnType<typeof fogReader> },
  input: Triple,
  alpha: Scalar,
  world: Triple,
  eye: Triple,
  horizon: Row,
  warm: Scalar,
) {
  if (data.fog) return vec4(grade(data.linear, data.fog)(input, world, eye, horizon, warm), alpha)
  if (data.linear) return linear(grade(true)(input, world, eye, horizon, warm), alpha)
  return display(input, alpha, (colour) => retroGrade(colour, world, eye, horizon, warm))
}
const grade = (hdr: boolean, fog?: ReturnType<typeof fogReader>) =>
  Fn(([input, world, eye, horizon, warm]: [Triple, Triple, Triple, Row, Scalar]) => {
    const haze = length(eye.sub(world)).sub(1.5).max(0).mul(horizon.a.negate()).exp().oneMinus()
    const cool = input.mul(vec3(0.73, 0.86, 1.24)).add(vec3(0.012, 0.014, 0.06))
    const adjusted = mix(cool, input.mul(vec3(1.1, 1.045, 0.88)), smoothstep(0.065, 0.39, input.r))
    const light = warm.greaterThan(0).select(adjusted, input)
    const colour = (
      fog ? fog({ fogDensity: horizon.a, fogColour: horizon.rgb }, light, eye, world) : mix(light, horizon.rgb, haze)
    ).toVar()
    if (hdr) return colour
    return shoulder(colour)
  })

export const retroGrade = grade(false)
