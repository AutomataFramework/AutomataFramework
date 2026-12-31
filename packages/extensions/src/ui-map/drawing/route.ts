import { distance2D, type Marker, type Vector2D } from '@automataframework/core'
import { createBlockers, createPathMap } from '../../paths/map.ts'
import type { PathsFile } from '../../paths/schema.ts'

export function objective(waypoint: Vector2D | null, markers: readonly Marker[]) {
  return waypoint ?? markers.find((marker) => marker.kind === 'goal')?.position2D
}

export function createRoute(file?: PathsFile, build = createPathMap) {
  if (!file) return (player: Vector2D, target: Vector2D) => [player, target]
  const paths = build(file)
  const blockers = createBlockers(file)
  const cells = file.grid?.rows.join('')
  function nearest(point: Vector2D) {
    let best = -1
    let distance = Infinity
    for (const [index, position] of paths.positions2D.entries()) {
      if (cells?.[index] === '#') continue
      const next = distance2D(position, point)
      if (next < distance) {
        best = index
        distance = next
      }
    }
    return best
  }

  let start = -1,
    end = -1
  let points: Vector2D[] = []
  return (player: Vector2D, target: Vector2D) => {
    const from = nearest(player)
    const to = nearest(target)
    if (from !== start || to !== end) {
      start = from
      end = to
      const route = from < 0 || to < 0 ? null : paths.route(blockers, from, to)
      points = route?.places.map((index) => paths.positions2D[index]!) ?? []
    }
    return [player, ...points, target]
  }
}
