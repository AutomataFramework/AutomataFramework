import { Fn, distance, exp, float, mix } from 'three/tsl'
import type { Film } from '../screen/slots.ts'
import type { Triple } from '../shared/records.ts'

export const heightFog = (film: Film, rgb: Triple, eye: Triple, point: Triple, direct?: Triple) =>
  Fn(() => {
    const h = point.y.sub(eye.y).mul(film.fogFalloff).clamp(-40, 40)
    // The horizontal limit avoids subtractive cancellation.
    const integral = h
      .abs()
      .lessThan(0.001)
      .select(float(1).sub(h.mul(0.5)), exp(h.negate()).oneMinus().div(h))
    const optical = film.fogDensity
      .mul(distance(point, eye))
      .mul(exp(eye.y.negate().mul(film.fogFalloff).clamp(-40, 40)))
      .mul(integral)
    const transmission = exp(optical.negate())
    if (direct) {
      const shaded = rgb.toVar()
      direct.mulAssign(transmission)
      return mix(film.fogColour, shaded, transmission)
    }
    return mix(film.fogColour, rgb, transmission)
  })()
