import { Loop, dot, float, mix, texture, vec2, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { Pair, Scalar, Triple } from '../../shared/records.ts'

type Air = { rayleigh: Triple; mie: Scalar; ozone: Scalar; forward: Scalar; ground: Triple; sun: Triple; light: Triple }

// Kilometres above a spherical Earth. At grazing angles, altitude grows along the ray.
const radius = 6360
const ceiling = 100
function path(height: Scalar, cosine: Scalar) {
  const start = height.add(radius)
  const along = start.mul(cosine)
  const shell = float(ceiling)
    .sub(height)
    .mul(start.add(radius + ceiling))
  const distance = along.pow2().add(shell).sqrt().sub(along)
  const blocked = along.lessThan(height.mul(start.add(radius)).sqrt().negate())
  function altitudeAt(offset: Scalar) {
    const squared = offset.mul(offset.add(along.mul(2))).add(start.pow2())
    return squared.max(0).sqrt().sub(radius).max(0)
  }
  return { distance, blocked, altitudeAt }
}
function medium(air: Air, height: Scalar) {
  const rayleigh = air.rayleigh.mul(height.div(-8).exp())
  const mie = air.mie.mul(height.div(-1.2).exp())
  const ozone = height.sub(25).abs().div(15).oneMinus().max(0).mul(air.ozone)
  const extinction = rayleigh.add(mie.mul(1.1)).add(vec3(0.00065, 0.00188, 0.000085).mul(ozone))
  return { rayleigh, mie, extinction }
}

export function transmittance(air: Air, uv: Pair) {
  const ray = path(uv.y.pow2().mul(ceiling), uv.x.mul(2).sub(1))
  const depth = vec3(0).toVar()
  const step = ray.distance.div(32)
  Loop(32, ({ i }) => {
    const altitude = ray.altitudeAt(float(i).add(0.5).mul(step))
    depth.addAssign(medium(air, altitude).extinction.mul(step))
  })
  return vec4(ray.blocked.select(vec3(0), depth.negate().exp()), 1)
}

export function skyView(air: Air, direction: Triple, table: TextureNode) {
  const ray = path(float(0.002), direction.y.max(0))
  const cosine = dot(direction, air.sun).clamp(-1, 1)
  const rayleighScale = 3 / (16 * Math.PI)
  const phase = cosine.pow2().add(1).mul(rayleighScale)
  const g = air.forward
  const lobe = g.pow2().add(1).sub(g.mul(cosine).mul(2))
  const miePhase = g
    .pow2()
    .oneMinus()
    .div(lobe.pow(1.5).mul(4 * Math.PI))
  const through = vec3(1).toVar(),
    radiance = vec3(0).toVar()
  Loop(24, ({ i }) => {
    // Quadratic intervals keep the densest samples close to the ground.
    const start = float(i).div(24).pow2().mul(ray.distance)
    const step = float(i).add(1).div(24).pow2().mul(ray.distance).sub(start)
    const offset = start.add(step.mul(0.5))
    const altitude = ray.altitudeAt(offset)
    const alongSun = air.sun.y.mul(radius + 0.002).add(cosine.mul(offset))
    const elevation = alongSun.div(altitude.add(radius))
    const sunlight = texture(table, vec2(elevation.mul(0.5).add(0.5), altitude.div(ceiling).sqrt())).level(float(0)).rgb
    const { rayleigh, mie, extinction } = medium(air, altitude)
    const attenuation = extinction.mul(step).negate().exp()
    const source = rayleigh.mul(phase).add(mie.mul(miePhase)).mul(sunlight)
    radiance.addAssign(through.mul(source).mul(attenuation.oneMinus()).div(extinction.max(1e-8)))
    through.mulAssign(attenuation)
  })
  const ground = air.ground.mul(air.sun.y.max(0).add(0.06))
  return vec4(mix(ground, radiance.mul(7), direction.y.smoothstep(-0.08, 0)).mul(air.light), 1)
}
