import { add3D, cross, dot, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { lightPortal, type ResolvedScene } from '@automataframework/3d/scene'

export function windows(objects: ResolvedScene['objects']) {
  return objects
    .filter((object) => object.visible)
    .map(({ components, world }) => {
      const [width, height] = lightPortal.parse(components!.lightPortal3D).size2D
      const column = (start: number) => ({ x: world[start]!, y: world[start + 1]!, z: world[start + 2]! })
      const across = scale3D(column(0), width)
      const up = scale3D(column(4), height)
      return { centre: column(12), across, up, normal: cross(across, up) }
    })
}

export type Window3D = ReturnType<typeof windows>[number]

// Convert uniform area density to solid angle. Sum every overlapping portal's
// contribution so two portals covering the same opening never double its energy.
function density(portal: Window3D, origin: Vector3D, ray: Vector3D) {
  const { centre, across, up, normal } = portal
  const cosineArea = dot(ray, normal)
  if (!cosineArea) return 0
  const delta = subtract3D(centre, origin)
  const distance = dot(delta, normal) / cosineArea
  if (distance <= 0) return 0
  const offset = subtract3D(scale3D(ray, distance), delta)
  const half = dot(normal, normal) / 2
  if (Math.abs(dot(cross(offset, up), normal)) > half || Math.abs(dot(cross(across, offset), normal)) > half) return 0
  return (distance * distance) / Math.abs(cosineArea)
}

export function throughWindows(portals: readonly Window3D[], samples: number, surface?: Vector3D | 'sky') {
  const guided = Math.ceil(samples / 2)
  return (origin: Vector3D, ray: Vector3D, sample: number, seed: number) => {
    if (sample < guided) {
      function uniform() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return (seed + 0.5) / 4294967296
      }
      const { centre, across, up, normal } = portals[Math.floor(uniform() * portals.length)]!
      const delta = subtract3D(centre, origin)
      if (!dot(delta, normal)) return 0
      const offset = add3D(scale3D(across, uniform() - 0.5), scale3D(up, uniform() - 0.5))
      normalize3D(add3D(delta, offset), ray)
    }
    const ordinary =
      surface === 'sky'
        ? ray.y > 0
          ? 1 / (2 * Math.PI)
          : 0
        : surface
          ? Math.max(0, dot(surface, ray)) / Math.PI
          : 1 / (4 * Math.PI)
    let combined = 0
    for (const portal of portals) combined += density(portal, origin, ray)
    const mixture = (guided * combined) / portals.length + (samples - guided) * ordinary
    return mixture ? (samples * ordinary) / mixture : 0
  }
}

export function windowSky(
  portals: readonly Window3D[],
  origin: Vector3D,
  rays: Vector3D[],
  blocked: (position: Vector3D, direction: Vector3D) => unknown,
) {
  const sample = throughWindows(portals, rays.length, 'sky')
  const sum = { x: 0, y: 0, z: 0 }
  let count = 0
  for (let index = 0; index < rays.length; index++) {
    const ray = { ...rays[(2 * index) % rays.length]! }
    const weight = sample(origin, ray, index, Math.imul(index + 1, 2654435761))
    if (weight && !blocked(origin, ray)) {
      count += weight
      add3D(sum, scale3D(ray, weight), sum)
    }
  }
  return { sum, count: Math.min(count, rays.length) }
}
