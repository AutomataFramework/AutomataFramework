import { type Vector2D, distance2D, lerp2D } from '@automataframework/core'

/** Straight-line distance between two saved points of the thread. */
export const spacing = 4
/** A crossing this close behind the ember is a wobble, not a loop. */
const fewestPoints = 8
/** A steady circle runs back along its own thread and never crosses it, so coming this near closes the loop too. */
const nearEnough = 5
const fewestNearPoints = 16

/** Drops the oldest points until the thread is no longer than `length`. */
export function trimThread(thread: readonly Vector2D[], length: number): Vector2D[] {
  let total = 0
  let first = thread.length - 1
  while (first > 0) {
    total += distance2D(thread[first]!, thread[first - 1]!)
    if (total > length) break
    first -= 1
  }
  return thread.slice(Math.max(first, 0))
}

/** How far along `from` to `to` it meets the other segment, from 0 to 1, or undefined when they miss. */
function meeting(from: Vector2D, to: Vector2D, start: Vector2D, end: Vector2D) {
  const along = { x: to.x - from.x, y: to.y - from.y }
  const other = { x: end.x - start.x, y: end.y - start.y }
  const cross = along.x * other.y - along.y * other.x
  if (cross === 0) return
  const gap = { x: start.x - from.x, y: start.y - from.y }
  const share = (gap.x * other.y - gap.y * other.x) / cross
  const across = (gap.x * along.y - gap.y * along.x) / cross
  if (share >= 0 && share <= 1 && across >= 0 && across <= 1) return share
}

export type Closing = {
  /** The closed outline, starting and ending where the thread crossed itself. */
  loop: Vector2D[]
  /** What is left of the thread behind the crossing. */
  tail: Vector2D[]
}

/** The loop made when the thread's end moves to `next`, taking the crossing or touch nearest the ember. */
export function closeLoop(thread: readonly Vector2D[], next: Vector2D): Closing | undefined {
  const last = thread.at(-1)
  if (!last) return
  for (let index = thread.length - fewestPoints; index > 0; index -= 1) {
    const share = meeting(last, next, thread[index - 1]!, thread[index]!)
    const near = index <= thread.length - fewestNearPoints && distance2D(next, thread[index]!) < nearEnough
    if (share === undefined && !near) continue
    const crossing = lerp2D(last, next, share ?? 1)
    return { loop: [crossing, ...thread.slice(index)], tail: [...thread.slice(0, index), crossing] }
  }
}

/** True when the point is inside the closed outline. */
export function insideLoop(loop: readonly Vector2D[], { x, y }: Vector2D): boolean {
  let inside = false
  for (const [index, point] of loop.entries()) {
    const before = loop.at(index - 1)!
    if (point.y > y === before.y > y) continue
    if (x < ((before.x - point.x) * (y - point.y)) / (before.y - point.y) + point.x) inside = !inside
  }
  return inside
}

/** The middle of the outline's points. */
export function middleOf(points: readonly Vector2D[]): Vector2D {
  const sum = points.reduce((total, { x, y }) => ({ x: total.x + x, y: total.y + y }), { x: 0, y: 0 })
  return { x: sum.x / points.length, y: sum.y / points.length }
}
