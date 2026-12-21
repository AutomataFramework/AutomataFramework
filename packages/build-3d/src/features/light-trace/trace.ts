import { add3D, dot3D, normalize3D, length3D, subtract3D, type Vector3D } from '@automataframework/core'
import { harmonics3D } from '@automataframework/3d/scene'
import { z } from 'zod'
import { along, type Occlusion3D } from '../light-occlusion/index.ts'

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
const lampSchema = z.object({ position3D: vector, colour, radius: z.number().nonnegative().default(0) })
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
export type LightOptions3D = z.input<typeof settings>
type Settings = z.output<typeof settings>

function sampler(seed: number) {
  function coordinate() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  return () => {
    for (;;) {
      const point = { x: coordinate(), y: coordinate(), z: coordinate() }
      const square = dot3D(point, point)
      if (square > 0 && square <= 1) return normalize3D(point)
    }
  }
}

export function traceProbe(
  cast: Occlusion3D,
  position3D: Vector3D,
  options: Settings,
  key: Settings['sunKeys'][number],
  index: number,
  surface?: Vector3D,
  directSun?: Float64Array,
) {
  const random = sampler(options.seed + Math.imul(index, 2654435761))
  const result = new Float64Array(surface ? 3 : 27)
  // Convolve incident radiance with the clamped cosine kernel once, at bake time.
  function project(ray: Vector3D, rgb: number[], weight: number) {
    if (surface) {
      const cosine = Math.max(0, dot3D(surface, ray))
      for (let i = 0; i < 3; i++) result[i] = result[i]! + (rgb[i]! * weight * cosine) / Math.PI
      return
    }
    for (const [band, value] of harmonics3D(ray).entries()) {
      const factor = value * weight * Math.PI * (band === 0 ? 1 : band < 4 ? 2 / 3 : 1 / 4)
      for (let channel = 0; channel < 3; channel++) {
        const slot = band * 3 + channel
        result[slot] = result[slot]! + rgb[channel]! * factor
      }
    }
  }
  function direct(origin: Vector3D, normal?: Vector3D) {
    const radiance = [0, 0, 0]
    function source(ray: Vector3D, rgb: number[], distance = Infinity, weight = 1) {
      const cosine = normal ? dot3D(normal, ray) : 1
      if (cosine <= 0 || cast(origin, ray, distance)) return
      if (!normal) project(ray, rgb, weight)
      else
        for (let channel = 0; channel < 3; channel++)
          radiance[channel] = radiance[channel]! + (rgb[channel]! * cosine * weight) / Math.PI
    }
    if (normal || !surface) source(normalize3D(key.direction), key.colour)
    if (!normal) directSun?.set(result)
    for (const lamp of options.lamps) {
      const count = lamp.radius && !normal ? options.samples : 1
      for (let sample = 0; sample < count; sample++) {
        const target = lamp.radius ? along(lamp.position3D, random(), lamp.radius) : lamp.position3D
        const delta = subtract3D(target, origin),
          distance = length3D(delta)
        source(normalize3D(delta), lamp.colour, distance, 1 / (count * Math.max(0.01, distance * distance)))
      }
    }
    return radiance
  }
  function gather(origin: Vector3D, ray: Vector3D, remaining: number): number[] {
    const hit = cast(origin, ray)
    if (!hit) return ray.y > 0 ? key.sky : [0, 0, 0]
    if (!remaining) return [0, 0, 0]
    const point = along(hit.position3D, hit.normal, 1e-5)
    const lighting = direct(point, hit.normal)
    // Adding a uniform sphere direction to the normal gives cosine-weighted scattering.
    const bounced = gather(point, normalize3D(add3D(hit.normal, random())), remaining - 1)
    return lighting.map((value, channel) => 0.6 * (value + bounced[channel]!))
  }
  direct(position3D)
  for (let sample = 0; sample < options.samples; sample++) {
    if (surface) {
      const ray = normalize3D(add3D(surface, random()))
      const rgb = gather(position3D, ray, 2)
      for (let i = 0; i < 3; i++) result[i] = result[i]! + rgb[i]! / options.samples
      continue
    }
    const ray = random()
    project(ray, gather(position3D, ray, 2), (4 * Math.PI) / options.samples)
  }
  return result
}
