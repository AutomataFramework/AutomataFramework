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
  smoothstep,
  uint,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import { matrixAt, recordAt, rows, type Rows, type Scalar, type Triple } from '../../shared/records.ts'
import { frame, imageAt, onScreen } from '../frame/frame.ts'
import { localShadow, shadowData, sunlight } from '../shadow/filter.ts'
import { directLight, eyeDirection, scattering, studioDirection, studioShade, type Surface } from './brdf.ts'

export function modernLighting({ input, choice }: ShaderContext) {
  const limit = Number(choice.parameters.lights)
  return {
    ...shadowData(input),
    film: frame(input),
    draw: rows(input, 'draw'),
    sky: imageAt(input, 'sky'),
    prior: choice.features.includes('OCCLUSION') ? imageAt(input, 'previousAO') : undefined,
    grid: limit > 4 ? recordAt(imageAt(input, 'grid')) : undefined,
    limit,
  }
}
export type Lighting = ReturnType<typeof modernLighting>
type FigureLight = { point: Triple; normal: Triple; base: Triple; sky: Scalar; ambient: Triple }
type MaterialLight = Surface & {
  ambient: Triple
  power: Scalar
  sky: Scalar
  ao: Scalar
  bent: Triple
  visibility: Scalar
}

export const contact = (lights: Rows, start: number, point: Triple, normal: Triple) =>
  Fn(() => {
    const darkness = float(0).toVar()
    Loop(16, ({ i }) => {
      const index = i.mul(2).add(start)
      const pool = lights(index),
        strength = lights(index.add(1))
      If(pool.w.lessThanEqual(0), () => {
        Break()
      })
      const delta = point.sub(pool.xyz)
      const local = delta.xz.mul(vec2(1, strength.y)).div(pool.w)
      const edge = dot(local, local).oneMinus().max(0)
      const lift = delta.y.div(0.024)
      darkness.addAssign(strength.x.mul(edge).mul(edge).div(lift.mul(lift).add(1)))
    })
    return darkness.min(0.42).mul(normal.y.max(0)).oneMinus()
  })()

function priorVisibility(data: Lighting, surface: Surface, nv: Scalar) {
  if (!data.prior) return float(1)
  const clip = matrixAt(data.draw, 24).mul(vec4(surface.point, 1))
  const uv = clip.xy.div(clip.w.max(0.0001)).mul(vec2(0.5, -0.5)).add(0.5)
  const sample = data.prior.sample(uv).level(float(0))
  const valid = data.film(6).y.greaterThan(0).and(clip.w.greaterThan(0)).and(onScreen(uv)).and(sample.y.greaterThan(0))
  const ao = valid.select(sample.x, 1)
  return nv
    .add(ao)
    .pow(exp2(surface.rough.mul(-16).sub(1)))
    .sub(1)
    .add(ao)
    .clamp(0, 1)
}

// The six faces follow the sky bake's +X,-X,+Y,-Y,+Z,-Z order at each mip.
function radiance(sky: TextureNode, direction: Triple, level: Scalar) {
  const { x, y, z } = direction
  const a = direction.abs()
  const first = a.x.greaterThanEqual(a.y.max(a.z)),
    second = a.y.greaterThanEqual(a.z)
  const face = first.select(
    x.lessThan(0).select(1, 0),
    second.select(y.lessThan(0).select(3, 2), z.lessThan(0).select(5, 4)),
  )
  const xFace = vec2(x.lessThan(0).select(z, z.negate()), y.negate())
  const yFace = vec2(x, y.lessThan(0).select(z.negate(), z))
  const zFace = vec2(z.lessThan(0).select(x.negate(), x), y.negate())
  const uv = first.select(xFace, second.select(yFace, zFace)).div(a.x.max(a.y).max(a.z)).mul(0.5).add(0.5)
  const rgb = sky.sample(vec2(uv.x, uv.y.add(face).div(6))).level(level).rgb
  return rgb.mul(rgb).mul(4)
}

function environment(data: Lighting, s: MaterialLight, hemi: Triple) {
  const { draw, lights, sky } = data
  const { base, normal, rough, metal, point, power, ambient } = s
  const view = eyeDirection(draw, point)
  const nv = dot(normal, view).clamp(0, 1)
  const { reflected } = scattering(draw, s, nv)
  const reflection = radiance(sky, reflect(view.negate(), normal), rough.mul(lights(1).w)).mul(
    priorVisibility(data, s, nv),
  )
  const irradiance = radiance(sky, s.bent, lights(1).w)
  const diffuse = reflected.oneMinus().mul(base).mul(metal.oneMinus())
  const specular = reflection.mul(reflected)
  const lit = ambient
    .add(irradiance.mul(s.sky))
    .mul(diffuse)
    .add(specular.mul(s.sky).mul(s.ao.add(rough).clamp(0, 1)))
  const bounce = ambient.add(vec3(0.12).sub(ambient.mul(0.5)).max(vec3(0)))
  const indirect = bounce.mul(lights(20).w).add(hemi).mul(diffuse).add(specular.mul(metal).mul(0.65))
  const studio = base
    .mul(dot(normal, studioDirection()).max(0).mul(0.6).add(0.24))
    .mul(lights(20).w)
    .add(specular.mul(0.4))
  const sun = lights(1)
    .rgb.mul(s.visibility)
    .mul(sunlight(data, point, normal))
    .mul(directLight(draw, s, lights(0).xyz))
  return power.equal(2).select(studio, power.equal(0).or(power.equal(3)).select(indirect, lit).add(sun))
}
function figureLight(data: Lighting, s: FigureLight, hemi: Triple) {
  const { draw, lights } = data
  const { normal, point, base } = s
  const strength = lights(20).w
  const ambient = s.ambient
    .mul(base)
    .mul(strength)
    .mul(smoothstep(0.19, 0.54, strength))
  const sky = radiance(data.sky, normal, lights(1).w).mul(0.12).mul(strength.oneMinus())
  const fill = base.mul(s.sky).mul(normal.y.mul(0.8).add(1)).mul(strength)
  const rim = draw(10).rgb.mul(
    smoothstep(0.08, 0.82, dot(normal, eyeDirection(draw, point)).abs().oneMinus()).add(0.024),
  )
  const sun = lights(1)
    .rgb.mul(sunlight(data, point, normal))
    .mul(dot(normal, lights(0).xyz).max(0))
    .mul(base)
    .mul(0.45)
  return ambient
    .add(base.mul(hemi.add(sky)))
    .add(fill)
    .add(rim)
    .add(sun)
}

// One normalized RGBA texel carries the four bytes of a cluster word on both backends.
function skipEmptyCell(data: Lighting, point: Triple, i: Node<'int'>) {
  const { grid } = data
  if (!grid) return
  const cell = point.sub(data.lights(20).xyz).mul(0.5).floor().add(8)
  const inside = cell.x.min(cell.y).min(cell.z).greaterThanEqual(0).and(cell.x.max(cell.y).max(cell.z).lessThan(16))
  If(inside, () => {
    const index = int(dot(cell, vec3(1, 16, 256)))
      .mul(Math.ceil(data.limit / 32))
      .add(i.div(32))
    const bytes = grid(index).mul(255).round()
    const mask = uint(bytes.x)
      .bitOr(uint(bytes.y).shiftLeft(8))
      .bitOr(uint(bytes.z).shiftLeft(16))
      .bitOr(uint(bytes.w).shiftLeft(24))
    If(mask.bitAnd(uint(1).shiftLeft(uint(i.mod(32)))).equal(uint(0)), () => {
      Continue()
    })
  })
}
function localLights(data: Lighting, s: MaterialLight | FigureLight) {
  const { lights, draw } = data
  const { point, normal, base } = s
  const sum = vec3(0).toVar()
  Loop(int(lights(0).w), ({ i }) => {
    skipEmptyCell(data, point, i)
    const lamp = lights(i.mul(2).add(21)),
      colour = lights(i.mul(2).add(22))
    const ray = lamp.xyz.sub(point)
    const radius = length(ray)
    If(radius.lessThan(lamp.w), () => {
      const falloff = radius.mul(radius).div(lamp.w.mul(lamp.w)).oneMinus()
      const direction = ray.div(radius.max(0.001))
      const brdf =
        'power' in s
          ? mix(base.mul(s.metal.oneMinus()), directLight(draw, s, direction), 0.72)
          : base.mul(dot(normal, direction).max(0).mul(0.72).add(0.28))
      const gain = falloff.mul(falloff).mul(direction.y.max(0).mul(0.28).add(0.72)).div(radius.mul(radius).add(0.48))
      sum.addAssign(
        colour.rgb
          .mul(brdf)
          .mul(gain)
          .mul(localShadow(data, ray.negate(), normal, int(colour.w))),
      )
    })
  })
  return sum
}
export const illuminateModern = (data: Lighting, s: MaterialLight | FigureLight) =>
  Fn(() => {
    const { lights, draw, film } = data
    const hemi = mix(vec3(0.74, 0.67, 0.61), vec3(0.88, 1, 1.18), s.normal.y.mul(0.5).add(0.5)).mul(film(15).x)
    const common = {
      point: s.point,
      normal: s.normal.toVar(),
      base: s.base.toVar(),
      sky: s.sky,
      ambient: s.ambient.toVar(),
    }
    const material =
      'power' in s ? { ...s, ...common, rough: s.rough.toVar(), visibility: s.visibility.toVar() } : common
    const lit = 'power' in material ? environment(data, material, hemi) : figureLight(data, material, hemi)
    const result = lit.add(localLights(data, material)).mul(contact(lights, 21 + data.limit * 2, s.point, s.normal))
    if (!('power' in material)) return result
    const studio = studioShade(draw, material, material.ambient, float(1)).mul(lights(20).w)
    return material.power.equal(4).select(studio, result)
  })()
