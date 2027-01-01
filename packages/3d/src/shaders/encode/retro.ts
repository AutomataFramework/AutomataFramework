import type { fogReader } from '../shared/fog.ts'
import { Fn, length, mix, smoothstep, vec3, vec4 } from 'three/tsl'
import { display, linear } from './encode.ts'
import type { Row, Scalar, Triple } from '../shared/records.ts'

export const peak = (colour: Triple) => colour.r.max(colour.g).max(colour.b)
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
  if (data.linear) {
    linearGrade ??= grade(true)
    return linear(linearGrade(input, world, eye, horizon, warm), alpha)
  }
  return display(input, alpha, (colour) => retroGrade(colour, world, eye, horizon, warm))
}
export function shoulder(colour: Triple) {
  const top = peak(colour).toVar(),
    excess = top.sub(0.85).max(0).toVar()
  return colour.mul(
    excess
      .mul(excess)
      .div(excess.add(0.145).mul(top.max(0.001)))
      .oneMinus(),
  )
}

// Retro compresses only the top 15 percent. Invert that shoulder before mixing the bottom with sky light.
export function decodeShoulder(colour: Triple) {
  const top = peak(colour)
  const amount = top.sub(0.85).max(0)
  return colour.mul(
    amount
      .mul(amount)
      .div(amount.negate().add(0.145).max(0.002).mul(top.max(0.001)))
      .add(1),
  )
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
let linearGrade: ReturnType<typeof grade> | undefined
