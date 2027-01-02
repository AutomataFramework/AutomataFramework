import { Fn, If, dot, mix, reflect, vec3, vec4 } from 'three/tsl'
import { atmosphereSlots } from '../light/slots.ts'
import { retroSceneSlots } from './slots.ts'
import { sheltered } from '../light/environment.ts'
import { pointLights, visibility } from '../light/light.ts'
import type { Lighting, Pair, Scalar, Triple } from '../light/inputs.ts'
import { glassSurface } from '../../surface/glass.ts'
import { skyReflection } from '../../surface/puddles.ts'

export const finishSurface = (
  data: Lighting,
  lit: Triple,
  world: Triple,
  normal: Triple,
  uv: Pair,
  transmission: Scalar,
  mask: Scalar,
  view: Triple,
  roughness?: Scalar,
  access?: Scalar,
  local?: (ray: Triple, fallback: Triple) => Triple,
) =>
  Fn(() => {
    const { draw, lights, record } = data
    const sceneDraw = retroSceneSlots(draw)
    const ray = reflect(view.negate(), normal).toVar()
    const cosine = dot(normal, view)
    const fallback = skyReflection(ray, atmosphereSlots(draw).fog.rgb, sceneDraw.skyTop)
    const environment = local?.(ray, fallback) ?? fallback
    const sky = access ? environment.mul(access) : environment
    const width = roughness?.pow2().mul(48).add(1)
    const glints = () => {
      const light = pointLights(data, world, normal, ray, width?.reciprocal().mul(80))
      return width ? light.div(width) : light
    }
    const result = vec4(lit, sceneDraw.opacity).toVar()
    If(transmission.greaterThan(0), () => {
      const pane = uv.sub(sceneDraw.regionCentre).mul(sceneDraw.regionScale)
      const glint = vec3(0).toVar()
      If(sheltered(record, lights.hasEnvironment, world).not(), () => {
        const sun = lights.sunDirectionStrength
        const strength = visibility(data, world, dot(normal, sun.xyz).max(0), normal)
          .mul(
            dot(ray, sun.xyz)
              .max(0)
              .pow(width ? width.reciprocal().mul(96) : 96),
          )
          .mul(2)
        glint.assign(lights.sunTintAmbient.rgb.mul(sun.w).mul(width ? strength.div(width) : strength))
      })
      glint.addAssign(glints())
      result.assign(glassSurface(lit, sky, glint, pane, cosine, sceneDraw.opacity))
    }).ElseIf(mask.greaterThan(0), () => {
      const grazing = cosine.clamp(0, 1).oneMinus()
      const fresnel = grazing.pow(5).mul(0.98).add(0.02)
      const lamps = glints()
      const sheen = sky.mul(grazing).mul(0.72).mul(mask)
      result.rgb.assign(mix(lit.add(sheen), sky.add(lamps), fresnel.mul(mask)))
    })
    return result
  })()
