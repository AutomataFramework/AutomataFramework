import {
  add3D,
  clamp,
  distance3D,
  length3D,
  scale3D,
  secondsFromTicks,
  subtract3D,
  ticksPerSecond,
  type Vector3D,
} from '@automataframework/core'
import { planes, type Steered, type Round } from './planes.ts'
import { solve } from './solve.ts'

export function approach(start: Vector3D, target: Vector3D, speed: number) {
  const delta = subtract3D(target, start)
  return scale3D(delta, clamp(speed / (length3D(delta) || 1), 0, ticksPerSecond))
}

export function steeredPosition(start: Vector3D, target: Vector3D | undefined, velocity: Vector3D) {
  if (!target) return
  const next = add3D(start, scale3D(velocity, secondsFromTicks(1)))
  // Let the route snap to the exact waypoint and advance its index on arrival.
  if (distance3D(next, target) > 1e-9) return next
}

function finite({ x, z }: Vector3D) {
  return Number.isFinite(x * x + z * z)
}

function valid(body: Round) {
  return finite(body.position3D) && body.radius >= 0 && Number.isFinite(body.radius)
}

function validWalker(walker: Steered) {
  return (
    valid(walker) && finite(walker.velocity3D) && finite(walker.wish3D) && Number.isFinite(walker.most * walker.most)
  )
}

const stopped = () => ({ x: 0, y: 0, z: 0 })

/**
 * Choose horizontal velocities in input order. Apply them together after the call.
 * Each walker shares avoidance with its eight nearest neighbours within four metres.
 * @param walkers - Previous positions and velocities, desired velocities and speed limits.
 * @param obstacles - Fixed circles in the horizontal plane.
 * @param seconds - Duration of the next tick in seconds.
 */
export function steer(walkers: readonly Steered[], obstacles: readonly Round[], seconds: number): readonly Vector3D[] {
  if (!(seconds > 0 && Number.isFinite(seconds))) return walkers.map(stopped)
  const bodies = walkers.filter(validWalker)
  const fixed = obstacles
    .filter(valid)
    .toSorted((a, b) => a.position3D.x - b.position3D.x || a.position3D.z - b.position3D.z || a.radius - b.radius)
  return walkers.map((walker) => {
    const { most, wish3D } = walker
    if (most <= 0 || !validWalker(walker)) return stopped()
    const velocity = solve(planes(walker, bodies, fixed, seconds), wish3D, most)
    return finite(velocity) ? velocity : stopped()
  })
}
