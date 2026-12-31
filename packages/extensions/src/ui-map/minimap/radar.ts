import { distance2D, type Vector2D } from '@automataframework/core'
import { edgePoint2D } from '@automataframework/shell/kit'
import type { MapBounds } from '../../map-geometry/geometry.ts'

export function playerUp(choice: 0 | 1 | 2, heading: unknown) {
  return choice === 0 ? heading === 'player' : choice === 2
}

export function trackHeading() {
  let previous: Vector2D | undefined
  let degrees: number | undefined
  return (position2D: Vector2D | undefined, facing?: number) => {
    if (!position2D) {
      previous = undefined
      degrees = undefined
    } else if (facing !== undefined) {
      degrees = facing
      previous = position2D
    } else if (!previous) {
      previous = position2D
    } else if (distance2D(previous, position2D) >= 1) {
      const east = position2D.x - previous.x
      const north = previous.y - position2D.y
      degrees = (Math.atan2(east, north) * 180) / Math.PI
      previous = position2D
    }
    return degrees
  }
}

export function radar(
  width: number,
  height: number,
  bounds2D: MapBounds,
  player: Vector2D,
  degrees: number | undefined,
  rotate: boolean,
  range = Math.max(bounds2D.width, bounds2D.height) / 6,
) {
  const center = { x: width / 2, y: height / 2 }
  const scale = range ? center.x / range : 1
  const turn = rotate && degrees !== undefined ? -degrees : 0
  const radians = (turn * Math.PI) / 180
  const cosine = Math.cos(radians)
  const sine = Math.sin(radians)
  const rim = { left: 7, top: 7, width: width - 14, height: height - 14 }
  const north = rotate
    ? edgePoint2D(rim, center, { x: center.x + sine, y: center.y - cosine, visible: false })
    : undefined
  return {
    north,
    direction: rotate ? 0 : (degrees ?? 0),
    cone: degrees === undefined ? 0 : 0.35 * Math.min(width, height),
    inverse: `translate(${player.x} ${player.y}) scale(${1 / scale}) rotate(${-turn}) translate(${-center.x} ${-center.y})`,
    transform: `translate(${center.x} ${center.y}) rotate(${turn}) scale(${scale}) translate(${-player.x} ${-player.y})`,
    edge(target?: Vector2D) {
      if (!target) return
      const box = { left: 10, top: 10, width: width - 20, height: height - 20 }
      const edge = edgePoint2D(box, center, this.screen(target))
      return edge.inside ? undefined : edge
    },
    screen(point: Vector2D) {
      const x = (point.x - player.x) * scale
      const y = (point.y - player.y) * scale
      return { x: center.x + cosine * x - sine * y, y: center.y + sine * x + cosine * y }
    },
  }
}
