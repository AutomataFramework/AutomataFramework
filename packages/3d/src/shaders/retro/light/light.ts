import { peak } from '../../encode/retro.ts'
import { retroVelocity } from '../../encode/encode.ts'
import { packLight } from '../../screen/sun.ts'
import type { ShaderContext } from '@automataframework/core/render'
import { retroPointLimit } from './layout.ts'
import { contactLimit } from '../../shared/layout.ts'
import { atmosphereSlots } from './slots.ts'
import {
  Break,
  Fn,
  If,
  Loop,
  dot,
  float,
  int,
  ivec2,
  length,
  mix,
  normalize,
  smoothstep,
  step,
  textureLoad,
  textureSize,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { blocked } from './environment.ts'
import type { Lighting, Row, Scalar, Triple } from './inputs.ts'

export { peak, encodeRetro, retroGrade } from '../../encode/retro.ts'
export const unitDirection = (axis: Triple) => axis.div(length(axis).max(0.000001))

export function filmOutputs(context: ShaderContext, data: Lighting, point: Triple, axis: Triple, colour: Row) {
  const motion = context.choice.features.includes('FILM_VELOCITY') ? { velocity: retroVelocity(context, point) } : {}
  if (!context.choice.features.includes('FILM_NORMAL')) return motion
  const normal = Fn(() => {
    // The MRT can read this attachment first. Evaluate lighting before reading its normal and sun share.
    colour.toVar()
    const direction = unitDirection(axis)
    const rough = float(context.choice.features.includes('UNLIT') ? 0 : 1)
    return data.share ? packLight(direction, rough, data.share, vec3(1)) : vec4(direction.mul(0.5).add(0.5), rough)
  })()
  return { ...motion, normal }
}

const lampCurve = (hardCones: boolean, exponent?: Scalar) =>
  Fn(([delta, radius, cone, normal, knee]: [Triple, Scalar, Row, Triple, Scalar]) => {
    const ray = delta.div(length(delta).max(0.00001)).toVar()
    const falloff = dot(delta, delta).div(radius.mul(radius)).oneMinus().toVar()
    const axis = length(cone.xyz).toVar()
    If(axis.greaterThan(0), () => {
      const cosine = dot(ray, cone.xyz).negate().div(axis)
      const graded = () => {
        falloff.mulAssign(smoothstep(cone.w, cone.w.add(0.00001).max(axis.sub(2)), cosine))
      }
      if (hardCones) {
        If(axis.sub(2).lessThanEqual(cone.w.add(0.000001)), () => {
          falloff.mulAssign(step(cone.w, cosine))
        }).Else(graded)
      } else graded()
    })
    if (exponent) return falloff.mul(falloff).max(0).pow(exponent).mul(dot(normal, ray).max(0))
    const strength = knee.sub(0.3).max(0).mul(2.1).mul(falloff).add(1)
    return falloff
      .mul(falloff)
      .mul(ray.y.max(0).mul(0.28).add(0.72))
      .mul(strength)
      .mul(dot(normal, ray).max(0).mul(0.72).add(0.28))
  })

export const lampLight = lampCurve(false)
export const pointLights = (
  { draw, lights, record, radial }: Lighting,
  world: Triple,
  normal: Triple,
  reflection?: Triple,
  exponent?: Scalar,
) =>
  Fn(() => {
    // Creating a TSL function allocates node IDs, even in scenes that never use the variant.
    const curve = radial || exponent ? lampCurve(!!radial, exponent) : lampLight
    const total = vec3(0).toVar()
    const knee = atmosphereSlots(draw).lightKnee
    Loop(retroPointLimit, ({ i }) => {
      const point = lights.pointLight(i),
        lamp = point.positionRange.toVar()
      If(lamp.w.lessThanEqual(0), () => {
        Break()
      })
      const delta = lamp.xyz.sub(world).toVar(),
        distance = length(delta).toVar()
      const origin = reflection ? world : world.add(normal.mul(0.002))
      If(distance.lessThan(lamp.w), () => {
        const environment = radial
          ? point.reserved.x.lessThan(0).select(float(0), lights.hasEnvironment)
          : lights.hasEnvironment
        If(blocked(record, environment, origin, lamp.xyz).not(), () => {
          const power = point.colourScale.toVar()
          const factor = reflection
            ? distance
                .div(lamp.w)
                .oneMinus()
                .pow(2)
                .mul(3)
                .mul(
                  dot(reflection, delta.div(distance.max(0.0001)))
                    .max(0)
                    .pow(80),
                )
            : curve(delta, lamp.w, point.cone, normal, knee)
          const weight = radial ? factor.mul(radial(point.reserved, delta)) : factor
          total.addAssign(power.rgb.mul(power.w).mul(weight))
        })
      })
    })
    if (reflection || exponent) return total
    const ratio = knee.div(knee.max(peak(total))).toVar()
    return total.mul(ratio.mul(float(2).sub(ratio)))
  })()

export const shadowDepth = Fn(([depth, cosine]: [Scalar, Scalar]) =>
  depth.sub(0.00015).sub(cosine.mul(cosine).oneMinus().max(0).sqrt().mul(0.0011).div(cosine.max(0.1))),
)

const shadowSamples = (shadow: TextureNode, point: Triple, cosine: Scalar) =>
  Fn(() => {
    const sum = float(0).toVar()
    const size = ivec2(textureSize(shadow, int(0))).toVar()
    const pixel = ivec2(point.xy.mul(vec2(size))).toVar()
    const centre = ivec2(pixel.x, size.y.sub(1).sub(pixel.y))
    const depth = shadowDepth(point.z, cosine)
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        const sample = textureLoad(shadow, centre.add(ivec2(x, y))).r
        sum.addAssign(sample.greaterThanEqual(depth).select(1, 0))
      }
    return sum.div(9)
  })()

export const visibility = ({ lights, shadow }: Pick<Lighting, 'lights' | 'shadow'>, world: Triple, cosine: Scalar) =>
  Fn(() => {
    const point = lights.sunProjection.mul(vec4(world, 1)).xyz.mul(0.5).add(0.5).toVar()
    const visible = float(1).toVar()
    const edge = peak(point.sub(0.5).abs())
    const fade = smoothstep(0.44, 0.498, edge)
    If(edge.lessThanEqual(0.498), () => {
      visible.assign(mix(shadowSamples(shadow, point, cosine), float(1), fade))
    })
    return visible
  })()

export const contactWeight = Fn(([world, pool, settings]: [Triple, Row, Row]) => {
  const delta = world.sub(pool.xyz)
  const local = delta.xz.mul(vec2(1, settings.y.add(1))).div(pool.w)
  const edge = dot(local, local).oneMinus().max(0)
  const lift = delta.y.div(0.024)
  return settings.x.mul(edge).mul(edge).div(lift.mul(lift).add(1))
})

export function contactShade(lights: Lighting['lights'], world: Triple, normal: Triple) {
  const contact = float(0).toVar()
  Loop(contactLimit, ({ i }) => {
    const region = lights.contact(i),
      pool = region.positionRadius.toVar()
    If(pool.w.lessThanEqual(0), () => {
      Break()
    })
    contact.addAssign(contactWeight(world, pool, region.strengthAspect))
  })
  return contact.min(0.42).mul(normal.y.max(0)).oneMinus()
}

export const illuminate = (data: Lighting, world: Triple, axis: Triple, ambient: Triple, weight: Scalar) =>
  Fn(() => {
    const { lights } = data
    const normal = unitDirection(axis).toVar(),
      sun = lights.sunDirectionStrength,
      tint = lights.sunTintAmbient
    const cosine = dot(normal, sun.xyz).max(0).toVar()
    const sunLight = tint.rgb.mul(sun.w).mul(cosine).mul(weight)
    const direct = sunLight.mul(data.cloud(world, visibility(data, world, cosine)))
    const shade = contactShade(lights, world, normal)
    const daylight = (data.sky ? ambient.mul(skyIrradiance(data.sky, normal)) : ambient).mul(tint.w).add(direct)
    const total = daylight.add(data.lamps ?? pointLights(data, world, normal))
    data.share?.assign(direct.div(total.max(vec3(0.000001))))
    return total.mul(shade)
  })()
function skyIrradiance(sky: TextureNode, normal: Triple) {
  const sample = (direction: Triple) => sky.sample(direction).level(float(5)).rgb.pow2().mul(4)
  return mix(sample(vec3(0, 0, 1)), sample(vec3(0, 1, 0)), normal.y.max(0))
}

export const skyLight = Fn(([sky, tint]: [Triple, Triple]) => {
  const z = sky.y.abs().oneMinus().sub(sky.z.abs())
  const sign = vec2(sky.y.greaterThanEqual(0).select(1, -1), sky.z.greaterThanEqual(0).select(1, -1))
  const bent = vec3(sky.yz.sub(sign.mul(z.negate().max(0))), z)
  const hemi = mix(vec3(0.76, 0.56, 0.44), vec3(0.78, 0.87, 1), normalize(bent).y.mul(0.5).add(0.5))
  return vec4(tint.mul(vec3(0.27, 0.23, 0.21).add(hemi.mul(sky.x.mul(0.46).add(0.2)))), sky.x.mul(0.75).add(0.25))
})
