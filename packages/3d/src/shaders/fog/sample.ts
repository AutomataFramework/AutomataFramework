import { Fn, dot, smoothstep, distance, float, mix, screenUV, texture3D, uniform, vec3, vec4 } from 'three/tsl'
import { Vector3, type Texture } from 'three/webgpu'
import type { Pair, Scalar, Triple, Row, Records } from '../shared/records.ts'

type Film = { fogDensity: Scalar; fogFalloff: Scalar; fogColour: Triple }
export function densityAt(density: Scalar, falloff: Scalar, height: Scalar, y: Scalar) {
  return density.mul(height.sub(y).mul(falloff).clamp(-40, 40).exp())
}
export function sliceAt(depth: Scalar, reach: Scalar) {
  return depth.add(1).log().div(reach.add(1).log())
}
export function sliceDepth(fraction: Scalar, reach: Scalar) {
  return reach.add(1).pow(fraction).sub(1)
}

export function opticalDepth(film: Film, height: Scalar, eye: Triple, point: Triple, depth: Scalar) {
  const slope = point.y.sub(eye.y).mul(film.fogFalloff).clamp(-40, 40).toVar()
  const horizontal = slope.abs().lessThan(0.001)
  const integral = horizontal.select(
    float(1).sub(slope.mul(0.5)).add(slope.pow2().div(6)),
    slope.negate().exp().oneMinus().div(horizontal.select(1, slope)),
  )
  return densityAt(film.fogDensity, film.fogFalloff, height, eye.y).mul(depth).mul(integral)
}
export function analytic(film: Film, height: Scalar, eye: Triple, point: Triple, depth: Scalar): Row {
  const amount = opticalDepth(film, height, eye, point, depth)
  const transmission = amount.negate().exp()
  return vec4(film.fogColour.mul(transmission.oneMinus()), transmission)
}

export function volumeAt(read: Records, item: Parameters<Records>[0]) {
  const index = item.mul(5)
  return {
    transform(point: Triple, w: number) {
      const p = vec4(point, w)
      return vec3(dot(read(index), p), dot(read(index.add(1)), p), dot(read(index.add(2)), p)).toVar()
    },
    material: read(index.add(3)),
    shape: read(index.add(4)),
  }
}

export function volumeMask(point: Triple, shape: Row) {
  const axis = point.abs()
  const box = axis.x.max(axis.y).max(axis.z).sub(1)
  const sphere = point.length().sub(1)
  const cone = point.xz.length().add(point.y).max(point.y.negate().sub(1))
  const inside = shape.x.equal(0).select(box, shape.x.equal(1).select(sphere, cone)).negate()
  return shape.y.equal(0).select(inside.greaterThanEqual(0).select(1, 0), smoothstep(0, shape.y.max(1e-7), inside))
}

export function blendFog(base: Row, colour: Triple, local: Row, shape: Row, mask: Scalar) {
  const tint = shape.w.equal(1).select(colour, local.rgb)
  const extra = local.w.mul(mask)
  const total = base.w.add(extra)
  const sum = vec4(mix(base.rgb, tint, extra.div(total.max(1e-8))), total)
  const replacedDensity = mix(base.w, local.w, mask)
  const replacedColour = replacedDensity
    .greaterThan(1e-6)
    .select(mix(base.rgb.mul(base.w), tint.mul(local.w), mask).div(replacedDensity.max(1e-6)), base.rgb)
  return shape.z.equal(1).select(vec4(replacedColour, replacedDensity), sum)
}

export function fogSample(volume?: Texture, distanceOnly = false, volumes?: typeof analytic) {
  const parameters = uniform(new Vector3())
  const picture = volume && texture3D(volume)
  function fogAt(uv: Pair, depth: Scalar) {
    const z = sliceAt(depth, parameters.y).mul(parameters.z)
    const value = picture!.sample(vec3(uv, z.sub(0.5).div(parameters.z))).level(float(0))
    return mix(vec4(0, 0, 0, 1), value, z.min(1))
  }
  const falloff = picture || distanceOnly ? undefined : uniform(0)
  function apply(
    film: Omit<Film, 'fogFalloff'> & { fogFalloff?: Scalar },
    rgb: Triple,
    eye: Triple,
    point: Triple,
    direct?: Triple,
  ) {
    return Fn(() => {
      const depth = distance(point, eye)
      if (distanceOnly && !volumes) {
        const transmission = depth.mul(film.fogDensity).negate().exp()
        const shaded = rgb.toVar()
        direct?.mulAssign(transmission)
        return mix(film.fogColour, shaded, transmission)
      }
      const fog = (
        picture
          ? fogAt(screenUV, depth)
          : (volumes ?? analytic)(
              {
                fogDensity: film.fogDensity,
                fogColour: film.fogColour,
                fogFalloff: distanceOnly ? float(0) : (film.fogFalloff ?? falloff!),
              },
              parameters.x,
              eye,
              point,
              depth,
            )
      ).toVar()
      const shaded = rgb.toVar()
      direct?.mulAssign(fog.w)
      return shaded.mul(fog.w).add(fog.rgb)
    })()
  }
  return { apply, parameters, picture, falloff }
}
