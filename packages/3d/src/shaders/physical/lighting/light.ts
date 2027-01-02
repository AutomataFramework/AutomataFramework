import { lobeLight, physicalLobes } from '../../surface/layers/lobes.ts'
import { sunVisibility } from '../../shared/shadows/visibility.ts'
import { localReflection } from '../../shared/probes/sample.ts'
import { environmentSampler } from '../../shared/probe.ts'
import { radiance } from '../../shared/radiance.ts'
import { cloudLight } from '../../shared/cloud.ts'
import { areaLighting } from './area.ts'
import { lampSampler } from '../../spots/cookie.ts'
import { coneStrength } from '../../spots/cone.ts'
import { radialLighting } from '../../shared/radial.ts'
import { lightingMode } from './layout.ts'
import { contactLimit, contactRows } from '../../shared/layout.ts'
import { previousClipTransform } from '../frame/slots.ts'
import { figureRim } from './slots.ts'
import {
  Break,
  Continue,
  Fn,
  If,
  Loop,
  dot,
  exp2,
  float,
  int,
  length,
  mix,
  reflect,
  refract,
  smoothstep,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import { recordAt, rows, type Scalar, type Triple } from '../../shared/records.ts'
import { frame, imageAt, onScreen } from '../frame/frame.ts'
import { localShadow, shadowData } from '../shadow/filter.ts'
import {
  directLight,
  eyeDirection,
  scattering,
  studioDirection,
  studioShade,
  type Surface,
} from '../../surface/brdf.ts'

export function physicalLighting(context: ShaderContext) {
  const { input, choice } = context
  const limit = Number(choice.parameters.lights)
  return {
    ...shadowData(input, choice.features.includes('ORTHOGRAPHIC'), choice.features, undefined, context),
    lobes: physicalLobes(context),
    cloud: cloudLight(context),
    rectangles: areaLighting(context),
    pictures: lampSampler(input, choice.features),
    cones: choice.features.includes('SPOT_CONES'),
    radial: radialLighting(context),
    film: frame(input),
    draw: rows(input, 'draw'),
    local: localReflection(context),
    probe: environmentSampler(input, choice.features),
    sky: imageAt(input, 'sky'),
    direct: choice.features.includes('CONTACT') ? vec3(0).toVar() : undefined,
    prior: choice.features.includes('OCCLUSION') ? imageAt(input, 'previousAO') : undefined,
    grid: limit > 4 && !choice.features.includes('DIRECT_LAMPS') ? recordAt(imageAt(input, 'grid')) : undefined,
    limit,
  }
}
export type Lighting = ReturnType<typeof physicalLighting>
type FigureLight = {
  metal?: Scalar
  rough?: Scalar
  point: Triple
  normal: Triple
  base: Triple
  sky: Scalar
  ambient: Triple
}
type MaterialLight = Surface & {
  perPixel?: boolean
  reflectionNormal?: Triple | undefined
  specularVisibility?: Scalar | undefined
  corners?: Scalar | undefined
  ambient: Triple
  mode: Scalar
  sky: Scalar
  ao: Scalar
  daylight?: Triple | undefined
  bent: Triple
  visibility: Scalar
}

export const contact = (lights: Lighting['lights'], start: number, point: Triple, normal: Triple) =>
  Fn(() => {
    const darkness = float(0).toVar()
    If(normal.y.greaterThan(0), () => {
      Loop(contactLimit, ({ i }) => {
        const index = i.mul(contactRows).add(start)
        const pool = lights.contactPool(index),
          strength = lights.contactStrength(index)
        If(pool.w.lessThanEqual(0), () => {
          Break()
        })
        const delta = point.sub(pool.xyz)
        const local = delta.xz.mul(vec2(1, strength.y)).div(pool.w)
        const edge = dot(local, local).oneMinus().max(0)
        const lift = delta.y.div(0.024)
        darkness.addAssign(strength.x.mul(edge).mul(edge).div(lift.mul(lift).add(1)))
      })
    })
    return darkness.min(0.42).mul(normal.y.max(0)).oneMinus()
  })()

function priorVisibility(data: Lighting, surface: Surface, nv: Scalar) {
  if (!data.prior) return float(1)
  const clip = previousClipTransform(data.draw).mul(vec4(surface.point, 1))
  const uv = clip.xy.div(clip.w.max(0.0001)).mul(vec2(0.5, -0.5)).add(0.5)
  const sample = data.prior.sample(uv).level(float(0))
  const valid = data.film.hasPreviousFrame
    .greaterThan(0)
    .and(clip.w.greaterThan(0))
    .and(onScreen(uv))
    .and(sample.z.greaterThan(0))
  const ao = valid.select(sample.x, 1)
  return nv
    .add(ao)
    .pow(exp2(surface.rough.mul(-16).sub(1)))
    .sub(1)
    .add(ao)
    .clamp(0, 1)
}

export { radiance } from '../../shared/radiance.ts'

function environment(data: Lighting, s: MaterialLight, hemi: Triple) {
  const { draw, lights, sky } = data
  const { base, normal, rough, metal, point, mode, ambient } = s
  const view = eyeDirection(draw, point, data.orthographic)
  const nv = dot(normal, view).clamp(0, 1)
  const { reflected } = scattering(draw, s, nv)
  const ray = reflect(view.negate(), s.reflectionNormal ?? normal)
  const reflectedSky = data.probe?.(ray, rough) ?? radiance(sky, ray, rough.mul(lights.skyMaxLevel))
  const incomingSky = data.local?.(point, ray, rough, reflectedSky) ?? reflectedSky
  const reflection = incomingSky.mul(priorVisibility(data, s, nv))
  const incoming = s.specularVisibility ? reflection.mul(s.specularVisibility) : reflection
  const specular = incoming.mul(reflected).toVar()
  const result = vec3(0).toVar()
  If(mode.equal(lightingMode.calibration), () => {
    result.assign(
      base
        .mul(dot(normal, studioDirection()).max(0).mul(0.6).add(0.24))
        .mul(lights.ambientStrength)
        .add(specular.mul(0.4)),
    )
  }).Else(() => {
    const shade = (light: Triple) => (s.corners ? light.mul(s.corners) : light)
    const diffuse = reflected.oneMinus().mul(base).mul(metal.oneMinus())
    if (s.perPixel) {
      result.assign(
        shade((s.daylight ? ambient.add(s.daylight) : ambient).mul(lights.ambientStrength))
          .mul(diffuse)
          .add(specular),
      )
    } else
      If(mode.equal(lightingMode.baked).or(mode.equal(lightingMode.probes)), () => {
        const bounce = ambient.add(vec3(0.12).sub(ambient.mul(0.5)).max(vec3(0)))
        result.assign(
          shade((s.daylight ? bounce.add(s.daylight) : bounce).mul(lights.ambientStrength).add(hemi))
            .mul(diffuse)
            .add(specular.mul(metal).mul(0.65)),
        )
      }).Else(() => {
        const irradiance = data.probe?.(s.bent).mul(data.film.bounceGain) ?? radiance(sky, s.bent, lights.skyMaxLevel)
        result.assign(
          shade(ambient.add(s.daylight ?? irradiance.mul(s.sky)))
            .mul(diffuse)
            .add(specular.mul(s.sky).mul(s.ao.add(rough).clamp(0, 1))),
        )
      })
    const sun = lights.sunDirection
    If(
      data.lobes ? s.visibility.greaterThan(0) : s.visibility.greaterThan(0).and(dot(normal, sun).greaterThan(0)),
      () => {
        const direct = lights.sunRadiance
          .mul(s.visibility)
          .mul(data.cloud(point, sunVisibility(data, point, normal)))
          .mul(data.lobes ? lobeLight(data, s, sun) : directLight(draw, s, sun, data.orthographic))
        data.direct?.assign(direct)
        result.addAssign(direct)
      },
    )
  })
  return result
}
function figureLight(data: Lighting, s: FigureLight, hemi: Triple) {
  const { draw, lights } = data
  const { normal, point, base } = s
  const strength = lights.ambientStrength
  const ambient = s.ambient
    .mul(base)
    .mul(strength)
    .mul(smoothstep(0.19, 0.54, strength))
  const sky = data.probe ? vec3(0) : radiance(data.sky, normal, lights.skyMaxLevel).mul(0.12).mul(strength.oneMinus())
  const fill = base.mul(s.sky).mul(normal.y.mul(0.8).add(1)).mul(strength)
  const rim = figureRim(draw).mul(
    smoothstep(
      0.08,
      0.82,
      dot(normal, eyeDirection(draw, point, data.orthographic))
        .abs()
        .oneMinus(),
    ).add(0.024),
  )
  const result = ambient
    .add(base.mul(hemi.add(sky)))
    .add(fill)
    .add(s.rough ? rim.mul(float(1.52).sub(s.rough)) : rim)
    .toVar()
  const cosine = dot(normal, lights.sunDirection)
  if (data.lobes) {
    const direct = lights.sunRadiance
      .mul(data.cloud(point, sunVisibility(data, point, normal)))
      .mul(lobeLight(data, figureFinish(s), lights.sunDirection))
    data.direct?.assign(direct)
    result.addAssign(direct)
    return result
  }
  If(cosine.greaterThan(0), () => {
    const direct = lights.sunRadiance
      .mul(data.cloud(point, sunVisibility(data, point, normal)))
      .mul(cosine)
      .mul(base)
      .mul(0.45)
    data.direct?.assign(direct)
    result.addAssign(direct)
  })
  return result
}

// One normalized RGBA texel carries the four bytes of a cluster word on both backends.
export function clusterMask(data: Pick<Lighting, 'grid' | 'lights' | 'orthographic' | 'limit'>, point: Triple) {
  const { grid } = data
  if (!grid) return
  const relative = data.orthographic
    ? data.lights.relative(point).div(data.lights.cellSize)
    : point.sub(data.lights.eye).mul(0.5)
  const cell = relative.floor().add(8).toVar()
  const inside = cell.x
    .min(cell.y)
    .min(cell.z)
    .greaterThanEqual(0)
    .and(cell.x.max(cell.y).max(cell.z).lessThan(16))
    .toVar()
  const first = int(dot(cell, vec3(1, 16, 256)))
    .mul(Math.ceil(data.limit / 32))
    .toVar()
  const mask = uint(0xffffffff).toVar()
  return (index: Node<'int'>) => {
    const bit = index.mod(32)
    If(inside.and(bit.equal(0)), () => {
      const bytes = grid(first.add(index.div(32)))
        .mul(255)
        .round()
      mask.assign(
        uint(bytes.x)
          .bitOr(uint(bytes.y).shiftLeft(8))
          .bitOr(uint(bytes.z).shiftLeft(16))
          .bitOr(uint(bytes.w).shiftLeft(24)),
      )
    })
    If(mask.bitAnd(uint(1).shiftLeft(uint(bit))).equal(uint(0)), () => {
      Continue()
    })
  }
}
function figureFinish(s: FigureLight): Surface {
  return { ...s, rough: s.rough ?? float(0.52), metal: s.metal ?? float(0) }
}
export function localLights(data: Lighting, s: MaterialLight | FigureLight) {
  const { lights, draw } = data
  const { point, normal, base } = s
  const sum = vec3(0).toVar()
  if (data.rectangles) sum.addAssign(data.rectangles(s, eyeDirection(draw, point, data.orthographic)))
  const skipEmptyCell = clusterMask(data, point)
  Loop(int(lights.pointCount), ({ i }) => {
    skipEmptyCell?.(i)
    const pointLight = lights.pointLight(i)
    const lamp = pointLight.positionRange,
      colour = pointLight.colourScale
    const ray = lamp.xyz.sub(point)
    const radius = length(ray)
    If(radius.lessThan(lamp.w), () => {
      const falloff = radius.mul(radius).div(lamp.w.mul(lamp.w)).oneMinus()
      const direction = ray.div(radius.max(0.001))
      const brdf = data.lobes
        ? lobeLight(data, 'mode' in s ? s : figureFinish(s), direction)
        : 'mode' in s
          ? mix(base.mul(s.metal.oneMinus()), directLight(draw, s, direction, data.orthographic), 0.72)
          : base.mul(dot(normal, direction).max(0).mul(0.72).add(0.28))
      const gain = falloff.mul(falloff).mul(direction.y.max(0).mul(0.28).add(0.72)).div(radius.mul(radius).add(0.48))
      const shaped = data.cones ? gain.mul(coneStrength(pointLight.cone, direction)) : gain
      const strength = data.pictures ? shaped.mul(data.pictures(i, pointLight.cone, ray)) : shaped
      sum.addAssign(
        colour.rgb
          .mul(colour.w)
          .mul(brdf)
          .mul(data.radial ? strength.mul(data.radial(pointLight.reserved, ray)) : strength)
          .mul(localShadow(data, ray.negate(), normal, int(pointLight.shadowSlot))),
      )
    })
  })
  return sum
}
export const illuminateModern = (data: Lighting, s: MaterialLight | FigureLight) =>
  Fn(() => {
    const { lights, draw, film } = data
    data.direct?.assign(vec3(0))
    const hemi = (
      data.probe?.(s.normal) ?? mix(vec3(0.74, 0.67, 0.61), vec3(0.88, 1, 1.18), s.normal.y.mul(0.5).add(0.5))
    ).mul(film.bounceGain)
    const common = {
      point: s.point,
      normal: s.normal.toVar(),
      base: s.base.toVar(),
      sky: s.sky,
      ambient: s.ambient.toVar(),
    }
    const material =
      'mode' in s
        ? { ...s, ...common, rough: s.rough.toVar(), visibility: s.visibility.toVar() }
        : s.rough
          ? { ...common, rough: s.rough, ...(s.metal && { metal: s.metal }) }
          : common
    const shade = () => {
      const lit = 'mode' in material ? environment(data, material, hemi) : figureLight(data, material, hemi)
      const weight = contact(lights, lights.contactStart(data.limit), s.point, s.normal)
      data.direct?.mulAssign(weight)
      const result = lit.add(localLights(data, material)).mul(weight)
      return data.lobes
        ? transmittedLight(data, 'mode' in material ? material : figureFinish(material), result)
        : result
    }
    if (!('mode' in material)) return shade()
    const result = vec3(0).toVar()
    If(material.mode.equal(lightingMode.directOnly), () => {
      result.assign(
        studioShade(draw, material, material.ambient, float(1), data.orthographic).mul(lights.ambientStrength),
      )
    }).Else(() => {
      result.assign(shade())
    })
    return result
  })()

function transmittedLight(data: Lighting, surface: Surface, lit: Triple) {
  const { normal, point, rough, base, metal } = surface
  const view = eyeDirection(data.draw, point, data.orthographic)
  const ray = refract(view.negate(), normal, 1 / 1.5)
  const sky = data.probe?.(ray, rough) ?? radiance(data.sky, ray, rough.mul(data.lights.skyMaxLevel))
  const weight = data.lobes!.transmission.mul(metal.oneMinus()).mul(dot(normal, view).abs().clamp(0, 1))
  return mix(lit, sky.mul(base.sqrt()), weight.mul(0.9))
}
