import { dot, normalize3D, length3D, subtract3D, type Vector3D } from '@automataframework/core'
import { z } from 'zod'
import { throughWindows, type Window3D } from './portals/portals.ts'
import type { transmission } from './tint/tint.ts'
import type { Occlusion } from './occlusion.ts'

const sampleHashMultiplier = 2654435761
const signBitMask = 0x80000000

const vector = z.object({ x: z.number(), y: z.number(), z: z.number() })
const colour = z.tuple([z.number().nonnegative(), z.number().nonnegative(), z.number().nonnegative()])
const sun = z.object({
  name: z
    .string()
    .regex(/^[a-z][a-z0-9-]*$/)
    .max(255),
  direction: vector.refine((value) => length3D(value) > 0),
  colour,
  sky: colour,
})
const radius = z.number().nonnegative().default(0)
const lampSchema = z.object({ position3D: vector, colour, radius, directSurfaceOnly: z.boolean().optional() })
export const settings = z.object({
  seed: z.int().default(7),
  samples: z.int().positive().default(64),
  spacing: z.number().positive().default(2),
  lamps: z.array(lampSchema).default([]),
  sunKeys: z
    .array(sun)
    .min(1)
    .max(4)
    .refine((keys) => new Set(keys.map((key) => key.name)).size === keys.length)
    .default([
      { name: 'day', direction: { x: 1, y: 3, z: -1 }, colour: [3, 2.8, 2.4], sky: [0.4, 0.55, 0.8] },
      { name: 'dusk', direction: { x: -4, y: 1, z: 1 }, colour: [1.5, 0.5, 0.2], sky: [0.2, 0.12, 0.18] },
      { name: 'night', direction: { x: 1, y: 2, z: 1 }, colour: [0.03, 0.04, 0.06], sky: [0.01, 0.02, 0.04] },
    ]),
})
/** Configures sampling for a lighting bake. */
export type LightOptions = z.input<typeof settings>
type Settings = z.output<typeof settings> & {
  transmit?: ReturnType<typeof transmission> | undefined
  portals?: readonly Window3D[] | undefined
}

type CubeRay = { ray: Vector3D; colours: Map<number, readonly number[]> }
const vector3D = (): Vector3D => ({ x: 0, y: 0, z: 0 })

const next = (value: number) => (Math.imul(value, 1664525) + 1013904223) | 0

export function probeTracer(cast: Occlusion, options: Settings, key: Settings['sunKeys'][number], surface?: Vector3D) {
  const result = new Float64Array(surface ? 3 : 27)
  const basis = new Float64Array(9)
  const sunRay = normalize3D(key.direction)
  const [primary, bounce, lampRay] = [vector3D(), vector3D(), vector3D()]
  const hit: NonNullable<ReturnType<Occlusion>> = { normal: vector3D(), position3D: vector3D(), distance: 0 }
  const shadow = cast.shadow ?? ((origin: Vector3D, ray: Vector3D, limit: number) => !!cast(origin, ray, limit))
  let seed = 0,
    red = 0,
    green = 0,
    blue = 0
  function random(ray: Vector3D, normal?: Vector3D) {
    let state = seed
    for (;;) {
      const first = next(state),
        second = next(first)
      state = next(second)
      const x = first / 2147483648,
        y = second / 2147483648,
        sampleZ = state / 2147483648
      const square = x * x + y * y + sampleZ * sampleZ
      if (square > 1 || square === 0) continue
      seed = state
      const length = Math.sqrt(square)
      ray.x = x / length
      ray.y = y / length
      ray.z = sampleZ / length
      break
    }
    if (normal) {
      ray.x += normal.x
      ray.y += normal.y
      ray.z += normal.z
      normalize3D(ray, ray)
    }
  }
  function project(ray: Vector3D, r: number, g: number, b: number, weight: number) {
    if (surface) {
      const cosine = Math.max(0, dot(surface, ray))
      result[0]! += (r * weight * cosine) / Math.PI
      result[1]! += (g * weight * cosine) / Math.PI
      result[2]! += (b * weight * cosine) / Math.PI
      return
    }
    // Match harmonics in the runtime without allocating a basis for every ray.
    const { x, y, z: directionZ } = ray
    basis[0] = 0.2820947918
    basis[1] = 0.4886025119 * y
    basis[2] = 0.4886025119 * directionZ
    basis[3] = 0.4886025119 * x
    basis[4] = 1.0925484306 * x * y
    basis[5] = 1.0925484306 * y * directionZ
    basis[6] = 0.3153915653 * (3 * directionZ * directionZ - 1)
    basis[7] = 1.0925484306 * x * directionZ
    basis[8] = 0.5462742153 * (x * x - y * y)
    for (let band = 0; band < basis.length; band++) {
      const factor = basis[band]! * weight * Math.PI * (band === 0 ? 1 : band < 4 ? 2 / 3 : 1 / 4)
      result[band * 3]! += r * factor
      result[band * 3 + 1]! += g * factor
      result[band * 3 + 2]! += b * factor
    }
  }
  function source(
    origin: Vector3D,
    normal: Vector3D | undefined,
    ray: Vector3D,
    sourceColour: [number, number, number],
    distance: number,
    weight: number,
  ) {
    const cosine = normal ? dot(normal, ray) : 1
    if (cosine <= 0) return
    // The renderer supplies unobstructed direct sun on surfaces.
    const throughGlassOnly = !!surface && !normal && ray === sunRay
    if (!options.transmit && shadow(origin, ray, distance)) return
    const rgb = options.transmit
      ? options.transmit(origin, ray, distance, sourceColour, throughGlassOnly)
      : sourceColour
    if (!rgb) return
    if (!normal) project(ray, rgb[0], rgb[1], rgb[2], weight)
    else {
      red += (rgb[0] * cosine * weight) / Math.PI
      green += (rgb[1] * cosine * weight) / Math.PI
      blue += (rgb[2] * cosine * weight) / Math.PI
    }
  }
  function direct(origin: Vector3D, normal?: Vector3D, directSun?: Float64Array) {
    red = green = blue = 0
    if (normal || !surface || options.transmit) source(origin, normal, sunRay, key.colour, Infinity, 1)
    directSun?.set(result)
    for (const lamp of options.lamps) {
      if (lamp.directSurfaceOnly && (normal || !surface)) continue
      const count = lamp.radius && !normal ? options.samples : 1
      for (let sample = 0; sample < count; sample++) {
        if (lamp.radius) {
          random(lampRay)
          lampRay.x = lamp.position3D.x + lampRay.x * lamp.radius
          lampRay.y = lamp.position3D.y + lampRay.y * lamp.radius
          lampRay.z = lamp.position3D.z + lampRay.z * lamp.radius
          subtract3D(lampRay, origin, lampRay)
        } else subtract3D(lamp.position3D, origin, lampRay)
        const distance = length3D(lampRay)
        normalize3D(lampRay, lampRay)
        source(origin, normal, lampRay, lamp.colour, distance, 1 / (count * Math.max(0.01, distance * distance)))
      }
    }
  }
  function sky(visible: boolean) {
    red = visible ? key.sky[0] : 0
    green = visible ? key.sky[1] : 0
    blue = visible ? key.sky[2] : 0
  }
  function gather(origin: Vector3D, ray: Vector3D, remaining: number, colours?: Map<number, readonly number[]>) {
    if (!remaining) return sky(ray.y > 0 && !shadow(origin, ray, Infinity))
    const found = cast.closest ? (cast.closest(origin, ray, hit) ? hit : undefined) : cast(origin, ray)
    if (!found) return sky(ray.y > 0)
    const { position3D, normal } = found
    const point = hit.position3D
    point.x = position3D.x + normal.x * 1e-5
    point.y = position3D.y + normal.y * 1e-5
    point.z = position3D.z + normal.z * 1e-5
    const albedo = colours?.get(found.face!)
    direct(point, normal)
    const r = red,
      g = green,
      b = blue
    random(bounce, normal)
    gather(point, bounce, remaining - 1, colours)
    red = (albedo?.[0] ?? 0.6) * (r + red)
    green = (albedo?.[1] ?? 0.6) * (g + green)
    blue = (albedo?.[2] ?? 0.6) * (b + blue)
  }
  const windows = options.portals?.length && throughWindows(options.portals, options.samples, surface)
  // The caller consumes the result before tracing another texel.
  return (position3D: Vector3D, index: number, directSun?: Float64Array, cube?: CubeRay) => {
    // Flipping the sign bit commutes with the odd LCG multiplier. Signed
    // coordinates then give the same [-1, 1) samples without unsigned conversion.
    seed = (options.seed + Math.imul(index, sampleHashMultiplier)) ^ signBitMask
    if (cube) {
      gather(position3D, cube.ray, 2, cube.colours)
      result.set([red, green, blue])
      return result.subarray(0, 3)
    }
    result.fill(0)
    direct(position3D, undefined, directSun)
    for (let sample = 0; sample < options.samples; sample++) {
      random(primary, surface)
      const weight = windows ? windows(position3D, primary, sample, seed) : 1
      gather(position3D, primary, 2)
      if (surface) {
        result[0]! += (red * weight) / options.samples
        result[1]! += (green * weight) / options.samples
        result[2]! += (blue * weight) / options.samples
      } else project(primary, red, green, blue, (4 * Math.PI * weight) / options.samples)
    }
    return result
  }
}

export function traceProbe(
  cast: Occlusion,
  position3D: Vector3D,
  options: Settings,
  key: Settings['sunKeys'][number],
  index: number,
  surface?: Vector3D,
  directSun?: Float64Array,
) {
  return probeTracer(cast, options, key, surface)(position3D, index, directSun)
}
