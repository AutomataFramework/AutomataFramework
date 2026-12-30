import { clamp, type Vector3D } from '@automataframework/core'

/** A stationary navigation obstacle with a centre and a radius in metres. */
export type Round = { readonly position3D: Vector3D; readonly radius: number }

/** One walker at the start of a tick. Use a unique, stable id and speeds in metres per second. */
export type Steered = {
  readonly id: string
  readonly position3D: Vector3D
  readonly velocity3D: Vector3D
  readonly radius: number
  readonly wish3D: Vector3D
  readonly most: number
}

// The allowed velocities satisfy x * velocity.x + z * velocity.z <= limit.
export type Plane = { x: number; z: number; limit: number }

function plane(walker: Steered, body: Round, seconds: number, neighbour?: Steered): Plane {
  const { position3D, velocity3D: velocity, radius } = walker
  const horizontal = body.position3D.x - position3D.x
  const depth = body.position3D.z - position3D.z
  const distance = Math.sqrt(horizontal * horizontal + depth * depth)
  const clearance = radius + body.radius
  const other = neighbour?.velocity3D
  const relativeX = velocity.x - (other?.x ?? 0)
  const relativeZ = velocity.z - (other?.z ?? 0)
  const gap = distance - clearance
  let x = distance ? horizontal / distance : neighbour && walker.id > neighbour.id ? -1 : 1
  let z = distance ? depth / distance : 0
  // Brake over half a second, but resolve existing overlap in one tick.
  const horizon = gap < 0 ? seconds : clamp(seconds, 0.5, Infinity)
  let limit = gap / horizon

  // Before contact, support the combined circle on a tangent. Keep the current
  // passing side, choosing the same local side for both walkers on a head-on approach.
  if (gap > 0 && relativeX * x + relativeZ * z > gap) {
    const side = relativeX * z - relativeZ * x < 0 ? -1 : 1
    const across = clearance / distance
    const along = side * Math.sqrt(1 - across * across)
    const normalX = x * across - z * along
    z = z * across + x * along
    x = normalX
    limit = 0
  }
  if (neighbour && neighbour.most > 0) {
    limit = (limit + x * (velocity.x + neighbour.velocity3D.x) + z * (velocity.z + neighbour.velocity3D.z)) / 2
  }
  // Overlapping bodies may need more than one tick to separate at full speed.
  return { x, z, limit: clamp(limit, -walker.most, Infinity) }
}

export function planes(walker: Steered, walkers: readonly Steered[], obstacles: readonly Round[], seconds: number) {
  const result = obstacles.map((body) => plane(walker, body, seconds))
  const near: { body: Steered; squared: number }[] = []
  for (const body of walkers) {
    if (body === walker) continue
    const x = body.position3D.x - walker.position3D.x
    const z = body.position3D.z - walker.position3D.z
    const squared = x * x + z * z
    if (squared <= 16) near.push({ body, squared })
  }
  near.sort((a, b) => a.squared - b.squared || (a.body.id < b.body.id ? -1 : a.body.id > b.body.id ? 1 : 0))
  for (const { body } of near.slice(0, 8)) result.push(plane(walker, body, seconds, body))
  return result
}
