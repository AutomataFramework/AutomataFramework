import { parallelBack } from '../../shared/view-position.ts'
import { clipTransform } from '../../shared/slots.ts'
import { drawEye } from '../frame/slots.ts'
import { directionalEnergy } from './slots.ts'
import { Fn, dot, float, int, mix, normalize, vec3 } from 'three/tsl'
import type { Rows, Scalar, Triple } from '../../shared/records.ts'

export type Surface = { base: Triple; metal: Scalar; rough: Scalar; normal: Triple; point: Triple }
export const studioDirection = () => normalize(vec3(-0.5, 0.8, 0.6))
export const eyeDirection = (draw: Rows, point: Triple, orthographic = false) =>
  orthographic ? parallelBack(clipTransform(draw)) : normalize(drawEye(draw).sub(point))

export function scattering(draw: Rows, surface: Surface, nv: Scalar) {
  const index = nv.clamp(0, 1).mul(19)
  const energy = (at: Scalar) => {
    const pair = directionalEnergy(draw, int(at))
    return int(at).mod(2).equal(1).select(pair.zw, pair.xy)
  }
  const e = mix(energy(index), energy(index.add(1).min(19)), index.fract())
  const loss = e.x.oneMinus()
  const f0 = mix(vec3(0.04), surface.base, surface.metal)
  const multiple = f0.mul(f0).mul(loss).div(f0.oneMinus().mul(loss).oneMinus())
  const reflected = f0.mul(e.x).add(f0.oneMinus().mul(e.y)).add(multiple)
  return { f0, multiple, reflected }
}

export const directLight = (draw: Rows, surface: Surface, light: Triple, orthographic = false) =>
  Fn(() => {
    const { base, metal, rough, normal, point } = surface
    const view = eyeDirection(draw, point, orthographic)
    const half = normalize(view.add(light))
    const nv = dot(normal, view).max(0.001),
      nl = dot(normal, light).max(0),
      nh = dot(normal, half).max(0)
    const { f0, multiple, reflected } = scattering(draw, surface, nv)
    const fresnel = f0.add(f0.oneMinus().mul(dot(view, half).clamp(0, 1).oneMinus().pow(5)))
    const square = rough.mul(rough)
    const alpha = square.mul(square).max(0.0001)
    const k = nh.mul(nh).mul(alpha.sub(1)).add(1)
    const mask = (cosine: Scalar) => cosine.mul(cosine).mul(alpha.oneMinus()).add(alpha).sqrt()
    const visibility = float(0.5).div(
      nl
        .mul(mask(nv))
        .add(nv.mul(mask(nl)))
        .max(0.00001),
    )
    const single = fresnel.mul(alpha).mul(visibility).div(k.mul(k))
    const diffuse = reflected.oneMinus().max(vec3(0)).mul(metal.oneMinus()).mul(base)
    return diffuse.add(single).add(multiple).mul(nl)
  })()

export function studioShade(draw: Rows, surface: Surface, ambient: Triple, power: Scalar, orthographic = false) {
  const { base, metal } = surface
  const flat = ambient.mul(mix(base, vec3(0.04), metal))
  const lit = ambient.mul(mix(base, mix(vec3(0.04), base, metal), metal))
  return power.equal(0).select(flat, lit.add(directLight(draw, surface, studioDirection(), orthographic).mul(power)))
}
