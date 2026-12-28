import {
  scale3D,
  add3D,
  cosine,
  cross,
  dot,
  length3D,
  normalize3D,
  sine,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import type { Mannequin3D } from '../garment-form/mannequin.ts'
import { slice3D, type Facet3D } from './cast.ts'
import { mix3D, smooth } from '../cloth/tube.ts'

const samples = 96
/** Room between a strap and the cloth beneath it, in metres. */
const room = 0.004
/** A strap from the far hip, up the chest, over the shoulder on `side` and down the back. */
export function sling3D(
  figure: Mannequin3D,
  {
    side,
    low,
    reach,
    width,
    ease,
    beneath,
  }: {
    side: number
    low: number
    reach: number
    width: number
    ease: (height: number) => number
    beneath: readonly Facet3D[]
  },
) {
  const supports = figure.supports.filter(({ joints: [name] }) => /^(pelvis|spine)/.test(name))
  const top = { ...figure.axis, x: figure.axis.x + side * reach, y: figure.neck }
  const hip = { ...figure.axis, x: figure.axis.x - side * (figure.girth(low, 0.25) + ease(low)), y: low }
  const up = normalize3D(subtract3D(top, hip))
  const forward = { x: 0, y: 0, z: 1 }
  const across = cross(forward, up)
  const middle = mix3D(hip, top, 0.55)
  /** Walk out from the middle of the body until the ray leaves the trunk. */
  function surface(center: Vector3D, angle: number) {
    const ray = add3D(scale3D(up, -cosine(angle)), scale3D(forward, sine(angle)))
    let near = 0,
      far = 0.7
    for (let i = 0; i < 22; i++) {
      const distance = (near + far) / 2
      const { x, y, z } = add3D(center, scale3D(ray, distance))
      const flat = Math.sqrt((x - figure.axis.x) ** 2 + (z - figure.axis.z) ** 2)
      if (flat < figure.girth(y, figure.heading({ x, y, z }).turn)) near = distance
      else far = distance
    }
    // Ease along the skin's own normal, because the ray can leave it at a shallow angle.
    for (const support of supports) near = Math.max(near, support.cast(center, ray))
    const skin = add3D(center, scale3D(ray, near))
    const slant = dot(ray, figure.facing(skin.y, figure.heading(skin).turn))
    return add3D(center, scale3D(ray, near + ease(skin.y) / Math.max(0.4, slant)))
  }
  const lines = new Map<number, { points: Vector3D[]; along: number[] }>()
  function line(u: number) {
    const known = lines.get(u)
    if (known) return known
    const center = add3D(middle, scale3D(across, (u - 0.5) * width))
    let points = Array.from({ length: samples + 1 }, (_, i) => surface(center, (2 * Math.PI * i) / samples))
    // A strap under tension spans small hollows.
    for (let pass = 0; pass < 6; pass++)
      points = points.map((point, i) =>
        mix3D(point, mix3D(points[(i + samples - 1) % samples]!, points[(i + 1) % samples]!, 0.5), 0.5),
      )
    // Its edges roll down onto the coat. Then lift it clear of the cloth here and halfway to the next line.
    const roll = 0.0055 * (1 - smooth(Math.min(u, 1 - u) / 0.14))
    const cuts = [0, -width / 8, width / 8].map((offset) =>
      slice3D(add3D(center, scale3D(across, offset)), across, beneath),
    )
    const rays = points.map((point) => normalize3D(subtract3D(point, center)))
    const sunk = points.map((point, i) => {
      const cloth = Math.max(...cuts.map((cast) => cast(rays[i]!)?.distance ?? 0))
      return Math.max(0, cloth + room + roll - length3D(subtract3D(point, center)))
    })
    let lift = sunk
    for (let pass = 0; pass < 6; pass++)
      lift = lift.map((_, i) => Math.max(sunk[i]!, (lift[(i + samples - 1) % samples]! + lift[(i + 1) % samples]!) / 2))
    points = points.map((point, i) => add3D(point, scale3D(rays[i]!, lift[i]! - roll)))
    const along = [0]
    for (let i = 1; i <= samples; i++) along.push(along[i - 1]! + length3D(subtract3D(points[i]!, points[i - 1]!)))
    lines.set(u, { points, along })
    return { points, along }
  }
  return (u: number, v: number) => {
    const { points, along } = line(u)
    const at = v * along.at(-1)!
    let i = 1
    while (i < samples && along[i]! < at) i++
    return mix3D(points[i - 1]!, points[i]!, (at - along[i - 1]!) / (along[i]! - along[i - 1]!))
  }
}
