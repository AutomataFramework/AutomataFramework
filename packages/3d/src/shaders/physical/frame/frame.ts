export { fogReader } from '../../fog/sample.ts'
export { filmInput, imageAt, pictures } from '../../shared/screen.ts'
import { clipTransform } from '../../shared/slots.ts'
export { frame } from '../../screen/slots.ts'
import { previousClipTransform, type Film } from './slots.ts'
import { Fn, vec2, vec4 } from 'three/tsl'
import type { Rows, Scalar, Triple } from '../../shared/records.ts'

export { filmRows, onScreen } from '../../shared/screen.ts'
export { heightFog } from '../../fog/height.ts'

const stable = (value: Scalar) => value.abs().lessThan(0.000001).select(0, value)
export const velocity = (draw: Rows, film: Film, world: Triple, prior: Triple, orthographic = false) =>
  Fn(() => {
    const now = clipTransform(draw).mul(vec4(world, 1))
    const last = previousClipTransform(draw).mul(vec4(prior, 1))
    if (orthographic) return now.xy.sub(film.jitter).sub(last.xy).mul(vec2(0.5, -0.5))
    const delta = now.xy
      .div(now.w)
      .sub(film.jitter)
      .sub(last.xy.div(last.w.max(0.0001)))
    return vec2(stable(delta.x), stable(delta.y)).mul(vec2(0.5, -0.5))
  })()
