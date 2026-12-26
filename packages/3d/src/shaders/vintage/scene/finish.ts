import { atmosphereSlots } from '../light/slots.ts'
import { vintageSceneSlots } from './slots.ts'
import { Fn, If, cross, dot, length, mix, normalize, reflect, smoothstep, vec2, vec3, vec4 } from 'three/tsl'
import { sheltered } from '../light/environment.ts'
import { pointLights, visibility } from '../light/light.ts'
import type { Lighting, Pair, Row, Scalar, Triple } from '../light/inputs.ts'
import { bandLimit, noiseAt } from './material.ts'

export const perturbNormalTan = Fn(([normal, tangent, uv, footprint, finish]: [Triple, Triple, Pair, Scalar, Row]) => {
  const axis = tangent.sub(normal.mul(dot(tangent, normal))).toVar()
  const gain = finish.y.mul(bandLimit(footprint, 0.18))
  const slope = (offset: Pair) => noiseAt(uv.add(offset).mul(11)).sub(noiseAt(uv.sub(offset).mul(11)))
  const result = normal.toVar()
  If(
    gain
      .notEqual(0)
      .and(finish.z.lessThanEqual(0))
      .and(finish.w.lessThanEqual(0))
      .and(length(axis).greaterThanEqual(0.001)),
    () => {
      const along = normalize(axis),
        step = vec2(footprint.mul(0.65).max(0.008), 0)
      const shift = along.mul(slope(step)).add(cross(normal, along).mul(slope(step.yx)))
      result.assign(normalize(normal.sub(shift.mul(gain).mul(0.38))))
    },
  )
  return result
})
export const wetPuddleMask = Fn(([point, footprint]: [Pair, Scalar]) => {
  const broad = noiseAt(point.mul(0.42).add(vec2(3.1, -1.7)))
  const rotated = vec2(dot(point, vec2(0.8, -0.6)), dot(point, vec2(0.6, 0.8))).toVar()
  const medium = noiseAt(rotated.mul(0.95).add(vec2(11.3, 5.9))).mul(bandLimit(footprint, 1.1))
  const fine = noiseAt(vec2(rotated.y, rotated.x.negate()).mul(2.1).add(vec2(-7.4, 13.2))).mul(
    bandLimit(footprint, 0.5),
  )
  return smoothstep(0.49, 0.555, broad.mul(0.58).add(medium.mul(0.28)).add(fine.mul(0.14)))
})
export const skyReflection = (ray: Triple, horizon: Triple, sky: Triple) =>
  mix(horizon, sky, smoothstep(-0.09, 0.32, ray.y))

export const windowReflection = Fn(
  ([lit, ray, pane, horizon, sky, glint, cosine, opacity]: [
    Triple,
    Triple,
    Pair,
    Triple,
    Triple,
    Triple,
    Scalar,
    Scalar,
  ]) => {
    const fresnel = cosine.abs().min(1).oneMinus().pow(4).mul(0.47).add(0.48)
    const vignette = smoothstep(0.82, 1, pane.x.abs().max(pane.y.abs())).mul(0.2).oneMinus()
    const reflection = mix(horizon, sky.mul(0.85), smoothstep(-0.17, 0.08, ray.y.add(pane.y.mul(0.12))))
    const stripe = pane.x.mul(cosine.sign()).sub(pane.y.mul(0.57)).add(ray.x.mul(0.6)).sub(0.15)
    const shine = horizon.mul(0.25).mul(smoothstep(0.02, 0.18, stripe.abs()).oneMinus())
    const result = mix(lit, reflection, fresnel)
      .add(glint)
      .mul(vignette)
      .add(shine)
      .mul(vec3(0.74, 0.93, 1))
    return vec4(result, opacity.mul(fresnel.sub(0.48).mul(2.4).add(1)).min(1))
  },
)

export const finishSurface = (
  data: Lighting,
  lit: Triple,
  world: Triple,
  normal: Triple,
  uv: Pair,
  id: Scalar,
  footprint: Scalar,
  eye?: Triple,
) =>
  Fn(() => {
    const { draw, lights, record } = data
    const sceneDraw = vintageSceneSlots(draw)
    const air = atmosphereSlots(draw)
    const view = normalize((eye ?? air.eye).sub(world)).toVar(),
      ray = reflect(view.negate(), normal).toVar()
    const cosine = dot(normal, view),
      horizon = air.fog.rgb,
      sky = sceneDraw.skyTop
    const result = vec4(lit, sceneDraw.opacity).toVar()
    const outdoors = () => sheltered(record, lights.hasEnvironment, world).not()
    If(id.equal(6), () => {
      const pane = uv.sub(sceneDraw.regionCentre).mul(sceneDraw.regionScale)
      const glint = vec3(0).toVar()
      If(outdoors(), () => {
        const sun = lights.sunDirectionStrength
        const strength = visibility(data, world, dot(normal, sun.xyz).max(0))
          .mul(dot(ray, sun.xyz).max(0).pow(96))
          .mul(2)
        glint.assign(lights.sunTintAmbient.rgb.mul(sun.w).mul(strength))
      })
      glint.addAssign(pointLights(data, world, normal, ray))
      result.assign(windowReflection(lit, ray, pane, horizon, sky, glint, cosine, sceneDraw.opacity))
    }).ElseIf(sceneDraw.rain.greaterThan(0).and(normal.y.greaterThan(0.7)), () => {
      If(outdoors(), () => {
        const puddle = wetPuddleMask(world.xz, footprint).toVar()
        const sheen = puddle.mul(cosine.abs().min(1).oneMinus().pow(3).mul(0.45).add(0.36))
        const diffuse = smoothstep(1, 2, lights.sunTintAmbient.w).mul(0.35).add(0.65).sub(puddle.mul(0.18))
        result.rgb.assign(lit.mul(diffuse).add(skyReflection(ray, horizon, sky).mul(sheen)))
      })
    })
    return result
  })()
