import { If, Loop, acos, cross, dot, float, int, length, mat3, mix, normalize, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import { rectangleRows } from '../../../uniform-layout/lighting.ts'
import { rows, type Scalar, type Triple } from '../../shared/records.ts'
import { imageAt } from '../../shared/screen.ts'

type Receiver = { point: Triple; normal: Triple; base: Triple; rough?: Scalar; metal?: Scalar }

// Integrate the four spherical edges in the transformed cosine frame.
function edge(first: Triple, second: Triple) {
  const axis = cross(first, second)
  const angle = acos(dot(first, second).clamp(-1, 1))
  return axis.mul(angle.div(length(axis).max(0.000001)))
}

function integral(transform: Node<'mat3'>, centre: Triple, across: Triple, up: Triple) {
  const corner = (point: Triple) => normalize(transform.mul(point)).toVar()
  const a = corner(centre.add(across).sub(up))
  const b = corner(centre.sub(across).sub(up))
  const c = corner(centre.sub(across).add(up))
  const d = corner(centre.add(across).add(up))
  const flux = edge(a, b)
    .add(edge(b, c))
    .add(edge(c, d))
    .add(edge(d, a))
    .div(2 * Math.PI)
    .toVar()
  const magnitude = length(flux)
  return dot(flux, flux).add(flux.z).div(magnitude.add(1)).max(0)
}

export function areaLighting({ choice, input }: ShaderContext) {
  if (!choice.features.includes('AREA_LIGHTS')) return
  const read = rows(input, 'rectangles')
  const matrix = imageAt(input, 'ltcMatrix')
  const amplitude = imageAt(input, 'ltcAmplitude')
  return ({ point, normal, base, rough = float(0.6), metal = float(0) }: Receiver, view: Triple) => {
    const cosine = dot(normal, view)
    const uv = vec2(rough, cosine.clamp(0, 1).oneMinus().sqrt())
      .mul(63 / 64)
      .add(0.5 / 64)
    const coefficients = matrix.sample(uv).level(float(0)).toVar()
    const scale = amplitude.sample(uv).level(float(0)).toVar()
    const inverse = mat3(
      vec3(coefficients.x, 0, coefficients.y),
      vec3(0, 1, 0),
      vec3(coefficients.z, 0, coefficients.w),
    )
    const projected = view.sub(normal.mul(cosine))
    const axis = normal.y
      .abs()
      .lessThan(0.99)
      .select(vec3(0, 1, 0), vec3(1, 0, 0))
    const tangent = normalize(dot(projected, projected).greaterThan(1e-8).select(projected, cross(axis, normal)))
    const basis = mat3(tangent, cross(tangent, normal), normal).transpose().toVar()
    const reflectance = mix(vec3(0.04), base, metal)
    const fresnel = reflectance.mul(scale.x).add(reflectance.oneMinus().mul(scale.y))
    const diffuse = base.mul(metal.oneMinus()).mul(reflectance.oneMinus())
    const sum = vec3(0).toVar()
    Loop(int(read(rectangleRows.across.index).w), ({ i }) => {
      const index = i.mul(rectangleRows.stride)
      const lamp = read(index)
      const centre = lamp.xyz.sub(point)
      const across = read(index.add(rectangleRows.across.index)).xyz
      const up = read(index.add(rectangleRows.up.index)).xyz
      const emission = read(index.add(rectangleRows.emission.index))
      const reach = dot(centre, centre).div(lamp.w.mul(lamp.w)).oneMinus()
      If(dot(cross(across, up), centre).greaterThan(0).and(reach.greaterThan(0)), () => {
        const matte = integral(basis, centre, across, up)
        const gloss = integral(inverse.mul(basis), centre, across, up)
        const reflected = diffuse.mul(matte).add(fresnel.mul(gloss))
        sum.addAssign(reflected.mul(emission.rgb).mul(emission.w).mul(reach).mul(reach))
      })
    })
    return sum
  }
}
