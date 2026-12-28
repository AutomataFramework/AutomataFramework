import { Fn, If, Loop, dot, exp, float, length, mix, sin, smoothstep, vec2, vec3, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import type { Pair, Row, Scalar, Triple } from '../shared/records.ts'
import { bandLimit, hashCell, noiseAt } from './band-limit.ts'
import { bumpNormal } from './bump.ts'

const rotate = (at: Pair) => vec2(dot(at, vec2(0.8, -0.6)), dot(at, vec2(0.6, 0.8)))

export function finePuddleNoise(point: Pair, drift: Pair) {
  const rotated = rotate(point.sub(drift)).toVar()
  return noiseAt(vec2(rotated.y, rotated.x.negate()).mul(2.1).add(vec2(-7.4, 13.2)))
}

export const puddleMask = Fn(([point, footprint, up, weather, grown]: [Pair, Scalar, Scalar, Row, Scalar]) => {
  const rain = weather.x.clamp(0, 1)
  const broad = noiseAt(point.mul(0.42).add(vec2(3.1, -1.7)))
  const medium = noiseAt(rotate(point).mul(0.95).add(vec2(11.3, 5.9))).mul(bandLimit(footprint, 1.1))
  const fine = finePuddleNoise(point, weather.zw).mul(bandLimit(footprint, 0.5))
  const noise = broad.mul(0.58).add(medium.mul(0.28)).add(fine.mul(0.14))
  const lower = float(0.74).sub(rain.mul(grown).mul(0.25))
  return smoothstep(0.85, 0.97, up)
    .mul(rain.mul(8).min(1))
    .mul(smoothstep(lower, lower.add(0.065), noise))
})

export const rippleHeight = Fn(([point, time, rain]: [Pair, Scalar, Scalar]) => {
  const origin = point.div(0.6).floor().toVar()
  const height = float(0).toVar()
  Loop(9, ({ i }) => {
    const cell = origin.add(vec2(float(i.mod(3)), float(i.div(3))).sub(1)).toVar()
    const phase = hashCell(cell.add(17)).toVar()
    const latest = time.div(1.25).add(phase).floor().toVar()
    // Keep the preceding drop until age four, when its amplitude has fallen by exp(-12).
    Loop(2, ({ i: drop }) => {
      const number = latest.sub(float(drop)).toVar()
      const seed = cell.add(vec2(37, 101).mul(number)).toVar()
      const offset = vec2(hashCell(seed), hashCell(seed.add(43)))
      const radius = length(point.sub(cell.add(offset).mul(0.6))).toVar()
      const threshold = hashCell(seed.add(79)).mul(0.85)
      const falls = smoothstep(threshold, threshold.add(0.15), rain.mul(0.75).add(0.25))
      const age = time.sub(number.sub(phase).mul(1.25)).mul(1.6).toVar()
      const wave = sin(
        radius
          .div(0.045)
          .sub(age.mul(2.2))
          .mul(2 * Math.PI),
      )
      const edge = smoothstep(0, 0.02, age.mul(0.25).add(0.07).sub(radius))
      height.addAssign(
        falls
          .mul(0.004)
          .mul(wave)
          .mul(exp(age.mul(-3)))
          .mul(edge),
      )
    })
  })
  return height
})

export function wetSurface(
  globals: ShaderContext['globals'],
  world: Triple,
  normal: Triple,
  footprint: Scalar,
  exposed: () => Scalar,
) {
  const weather = globals('surfaceRain') as Row
  const grown = globals('grown') as Scalar
  return Fn(() => {
    const pixel = footprint.toVar()
    const result = vec4(normal, 0).toVar()
    If(weather.x.greaterThan(0).and(normal.y.greaterThan(0.85)), () => {
      const point = vec2(world.x, world.z.negate())
      const mask = puddleMask(world.xz, pixel, normal.y, weather, grown).mul(exposed()).toVar()
      const height = (at: Pair) => rippleHeight(vec2(at.x, at.y.negate()), weather.y, weather.x)
      const bent = bumpNormal(height, 0.045)(normal, vec3(1, 0, 0), point, pixel, mask)
      result.assign(vec4(bent, mask))
    })
    return result
  })()
}

export const wetRoughness = (roughness: Scalar, mask: Scalar) => mix(roughness, 0.05, mask)
export const wetColour = (base: Triple, mask: Scalar) => base.mul(mask.mul(0.35).oneMinus())
export const skyReflection = (ray: Triple, horizon: Triple, sky: Triple) =>
  mix(horizon, sky, smoothstep(-0.09, 0.32, ray.y))
