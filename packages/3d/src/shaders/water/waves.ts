import { pondSlots } from './slots.ts'
import { parallelBack } from '../shared/view-position.ts'
import { clipTransform } from '../shared/slots.ts'
import { drawEye } from '../surface/slots.ts'
import type { Film } from '../screen/slots.ts'
import { Fn, cos, dot, exp, mix, normalize, reflect, sin, smoothstep, vec2, vec3 } from 'three/tsl'
import type { Rows, Pair, Scalar, Triple } from '../shared/records.ts'
import type { ShadowData } from '../shared/shadows/filter.ts'
import { sunVisibility } from '../shared/shadows/visibility.ts'

const phase = (flow: Pair, direction: Pair, k: number, time: Scalar) =>
  dot(flow, direction)
    .mul(k)
    .sub(time.mul(Math.sqrt(9.81 * k)))
function wave(direction: Pair, angle: Scalar, amplitude: number) {
  return vec3(direction.x.mul(cos(angle)), sin(angle), direction.y.mul(cos(angle))).mul(amplitude)
}
export const displacement = (film: Film, place: Pair, count: number) =>
  Fn(() => {
    const time = film.time
    const flow = place.sub(film.waterFlow.mul(time))
    const result = vec3(0).toVar()
    for (let i = 0; i < count; i++) {
      const angle = 0.64 + i * 1.73,
        k = 6 + i * 5
      const direction = vec2(Math.cos(angle), Math.sin(angle))
      result.addAssign(wave(direction, phase(flow, direction, k, time), 0.155 / k))
    }
    return result
  })()
export function waterLight(data: ShadowData, point: Triple) {
  const sun = data.lights.sunRadiance.mul(sunVisibility(data, point, vec3(0, 1, 0)))
  const diffuse = vec3(0.14, 0.2, 0.27).add(sun.mul(data.lights.sunHeight.max(0)))
  return { sun, diffuse }
}

function pondWaves(pond: ReturnType<typeof pondSlots>, uv: Pair, point: Triple) {
  const edge = uv.min(uv.oneMinus()).mul(pond.size)
  const shore = edge.x.min(edge.y)
  const fade = smoothstep(0, 0.22, shore)
  const flow = point.xz.sub(pond.flow.mul(pond.time))
  const component = (direction: Pair, k: number, amplitude: number) => {
    const angle = phase(flow, direction, k, pond.time)
    const steepness = k * amplitude
    return {
      offset: wave(direction, angle, amplitude),
      slope: direction.mul(steepness).mul(cos(angle)).div(sin(angle).mul(steepness).oneMinus()),
    }
  }
  const first = component(vec2(0.8, 0.6), 6, 0.026),
    second = component(vec2(-0.6, 0.8), 11, 0.014)
  return {
    flow,
    shore,
    fade,
    offset: first.offset.add(second.offset).mul(fade),
    gradient: first.slope.add(second.slope).mul(fade),
  }
}
export function pondVertex(draw: Rows, uv: Pair) {
  const pond = pondSlots(draw)
  const point = pond.origin.add(vec3(uv.x.mul(pond.width), 0, uv.y.mul(pond.length)))
  return point.add(pondWaves(pond, uv, point).offset)
}
export function pondColour(data: ShadowData & { draw: Rows }, uv: Pair, point: Triple) {
  const { draw } = data
  const pond = pondSlots(draw)
  const { flow, shore, fade, gradient } = pondWaves(pond, uv, point)
  const normal = normalize(vec3(gradient.x.negate(), 1, gradient.y.negate()))
  const foam = smoothstep(0.01, 0.06, shore.add(sin(flow.x.mul(31).add(flow.y.mul(23))).mul(0.008))).oneMinus()
  const { sun, diffuse } = waterLight(data, point)
  const view = data.orthographic ? parallelBack(clipTransform(draw)) : normalize(drawEye(draw).sub(point))
  const glint = dot(reflect(view.negate(), normal), data.lights.sunDirection).max(0).pow(108)
  const fresnel = dot(view, normal).clamp(0, 1).oneMinus().pow(5).mul(0.8).add(0.04)
  const depth = pond.depth.mul(fade)
  const water = mix(vec3(0.15, 0.53, 0.51), vec3(0.01, 0.13, 0.21), exp(depth.mul(-3)).oneMinus())
  return mix(
    mix(water, vec3(0.46, 0.71, 0.94), fresnel)
      .mul(diffuse)
      .add(sun.mul(glint).mul(3)),
    diffuse.mul(0.92),
    foam,
  )
}
