import type { ShaderContext } from '@automataframework/core/render'
import {
  BRDF_GGX,
  D_GGX_Anisotropic,
  V_GGX_SmithCorrelated_Anisotropic,
  cos,
  cross,
  dot,
  float,
  length,
  mix,
  smoothstep,
  vec3,
} from 'three/tsl'
import { unitNormal } from '../../shared/light.ts'
import { rows, type Row, type Rows, type Scalar, type Triple } from '../../shared/records.ts'
import { eyeDirection, type Surface } from '../brdf.ts'

export function physicalLobes({ choice, input }: ShaderContext) {
  if (!choice.features.includes('MATERIAL_LOBES')) return
  const read = rows(input, 'materialLobes')
  const { x: coat, y: sheen, z: anisotropy, w: iridescence } = read(0)
  const { x: subsurface, y: transmission, z: rough, w: metal } = read(1)
  return { coat, sheen, anisotropy, iridescence, subsurface, transmission, rough, metal }
}

export function coneWeight(direction: Triple, cone: Row) {
  const axis = length(cone.xyz)
  const cosine = dot(direction, cone.xyz).negate().div(axis.max(0.00001))
  return axis.greaterThan(0).select(smoothstep(cone.w, axis.sub(2).max(cone.w.add(0.00001)), cosine), 1)
}

export function lobeLight(
  data: { draw: Rows; orthographic: boolean; lobes: ReturnType<typeof physicalLobes> },
  surface: Surface,
  light: Triple,
) {
  const { coat, sheen, anisotropy, iridescence, subsurface, transmission } = data.lobes!
  const { point, base, normal, rough, metal } = surface
  const view = eyeDirection(data.draw, point, data.orthographic)
  const half = unitNormal(view.add(light))
  const cosine = dot(normal, light).clamp(-1, 1)
  const front = cosine.max(0)
  const grazing = dot(normal, view).clamp(0, 1).oneMinus()
  const axis = normal.y
    .abs()
    .lessThan(0.99)
    .select(vec3(0, 1, 0), vec3(1, 0, 0))
  const tangent = unitNormal(cross(axis, normal))
  const bitangent = cross(normal, tangent)
  const alphaB = rough.max(0.12).pow(2)
  const alphaT = mix(alphaB, 1, anisotropy.pow(2))
  const distribution = D_GGX_Anisotropic({
    alphaT,
    alphaB,
    dotNH: dot(normal, half).abs(),
    dotTH: dot(tangent, half),
    dotBH: dot(bitangent, half),
  }) as unknown as Scalar
  const visibility = V_GGX_SmithCorrelated_Anisotropic({
    alphaT,
    alphaB,
    dotTV: dot(tangent, view),
    dotBV: dot(bitangent, view),
    dotTL: dot(tangent, light),
    dotBL: dot(bitangent, light),
    dotNV: grazing.oneMinus().max(0.001),
    dotNL: front,
  }) as unknown as Scalar
  const film = cos(vec3(14, 17, 21).mul(dot(view, half).clamp(0, 1)))
    .mul(0.35)
    .add(0.48)
  const reflectance = mix(mix(vec3(0.04), base, metal), film, iridescence)
  const coatInputs = {
    lightDirection: light,
    viewDirection: view,
    normalView: normal,
    f0: vec3(0.04),
    f90: float(1),
    roughness: float(0.18),
  }
  const clear = (BRDF_GGX(coatInputs) as unknown as Triple).mul(coat)
  const fresnelWeight = dot(view, half).clamp(0, 1).oneMinus().pow(5)
  const gloss = mix(reflectance, vec3(1), fresnelWeight).mul(distribution).mul(visibility).mul(Math.PI)
  const inverse = float(1).div(rough.max(0.25).pow(2))
  const velvet = dot(normal, half)
    .abs()
    .pow(2)
    .oneMinus()
    .max(0.0078125)
    .pow(inverse.mul(0.5))
    .mul(inverse.add(2))
    .mul(0.5)
  const fuzz = base
    .sqrt()
    .mul(sheen)
    .mul(velvet)
    .div(grazing.oneMinus().add(front.mul(grazing)).mul(4).max(1))
  const diffuse = base.mul(metal.oneMinus()).mul(transmission.oneMinus())
  const wrapped = cosine.add(0.6).max(0).div(1.6)
  const scatter = mix(front, wrapped.add(cosine.negate().max(0).mul(0.4)), subsurface)
  const body = diffuse.mul(scatter).add(gloss.add(fuzz).mul(front))
  const fresnel = grazing.pow(5).mul(0.96).add(0.04)
  return body.mul(coat.mul(fresnel).oneMinus()).add(clear.mul(front).mul(Math.PI))
}
