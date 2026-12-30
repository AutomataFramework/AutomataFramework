import type { Vector3D } from '@automataframework/core'
import type { Edge, PathStep, Portal } from './links.ts'

const same = (one: Vector3D, two: Vector3D) => one.x === two.x && one.z === two.z

function turn(origin: Vector3D, first: Vector3D, second: Vector3D) {
  return (first.x - origin.x) * (second.z - origin.z) - (first.z - origin.z) * (second.x - origin.x)
}

function corners(start: Vector3D, portals: Portal[], end: Vector3D) {
  const result: Vector3D[] = []
  portals.push({ left: end, right: end })
  let apex = start
  let left = apex,
    right = apex
  let leftIndex = 0,
    rightIndex = 0
  for (let index = 0; index < portals.length; index++) {
    const next = portals[index]!
    if (turn(apex, right, next.right) >= 0) {
      if (!same(right, apex) && turn(apex, left, next.right) >= 0) {
        result.push(left)
        apex = left
        right = apex
        rightIndex = leftIndex
        index = leftIndex
        continue
      }
      right = next.right
      rightIndex = index
    }
    if (turn(apex, left, next.left) <= 0) {
      if (!same(left, apex) && turn(apex, right, next.left) <= 0) {
        result.push(right)
        apex = right
        left = apex
        leftIndex = rightIndex
        index = rightIndex
        continue
      }
      left = next.left
      leftIndex = index
    }
  }
  if (apex !== end) result.push(end)
  return result
}

export function pull(from3D: Vector3D, edges: Edge[], to3D: Vector3D) {
  const steps: PathStep[] = []
  let portals: Portal[] = []
  let start = from3D
  function walk(end: Vector3D) {
    for (const point of corners(start, portals, end)) {
      if (point.x !== start.x || point.y !== start.y || point.z !== start.z) steps.push({ kind: 'walk', to3D: point })
      start = point
    }
  }
  for (const edge of edges) {
    if ('link' in edge) {
      walk(edge.link.from3D)
      steps.push(edge.link)
      start = edge.link.to3D
      portals = []
    } else portals.push(edge)
  }
  walk(to3D)
  return steps
}
