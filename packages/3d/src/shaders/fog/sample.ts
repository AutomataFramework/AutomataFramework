import { Fn, distance, float, mix, screenUV, texture3D, uniform, vec3, vec4 } from 'three/tsl'
import { Vector3, type Texture } from 'three/webgpu'
import type { Pair, Scalar, Triple } from '../shared/records.ts'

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

export function analytic(film: Film, height: Scalar, eye: Triple, point: Triple, depth: Scalar) {
  const slope = point.y.sub(eye.y).mul(film.fogFalloff).clamp(-40, 40).toVar()
  const horizontal = slope.abs().lessThan(0.001)
  const integral = horizontal.select(
    float(1).sub(slope.mul(0.5)).add(slope.pow2().div(6)),
    slope.negate().exp().oneMinus().div(horizontal.select(1, slope)),
  )
  const amount = densityAt(film.fogDensity, film.fogFalloff, height, eye.y).mul(depth).mul(integral)
  const transmission = amount.negate().exp()
  return vec4(film.fogColour.mul(transmission.oneMinus()), transmission)
}

export function fogSample(volume?: Texture, distanceOnly = false) {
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
      if (distanceOnly) {
        const transmission = depth.mul(film.fogDensity).negate().exp()
        const shaded = rgb.toVar()
        direct?.mulAssign(transmission)
        return mix(film.fogColour, shaded, transmission)
      }
      const fog = (
        picture
          ? fogAt(screenUV, depth)
          : analytic(
              { fogDensity: film.fogDensity, fogColour: film.fogColour, fogFalloff: film.fogFalloff ?? falloff! },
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
