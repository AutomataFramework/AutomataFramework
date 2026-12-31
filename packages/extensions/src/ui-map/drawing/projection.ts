import type { Vector2D } from '@automataframework/core'
import { edgePoint2D } from '@automataframework/shell/kit'
import { extent, type MapBounds } from '../../map-geometry/geometry.ts'

export function markerBounds(markers: readonly { position2D: Vector2D }[]) {
  const box = extent()
  for (const { position2D } of markers) box.include(position2D.x, position2D.y)
  return box.bounds(0.05)
}

const style = ({ x, y }: Vector2D) => 'left:' + x + 'px;top:' + y + 'px'

export type Camera = { inverse: string; transform: string; screen(point: Vector2D): Vector2D }

export function projection(
  width: number,
  height: number,
  size: MapBounds,
  inset: number,
  zoom: number,
  center?: Vector2D,
  camera?: Camera,
) {
  const room = (length: number) => Math.max(0, length - 2 * inset)
  const inner = { left: inset, top: inset, width: room(width), height: room(height) }
  const fit = Math.min(
    size.width ? inner.width / size.width : Infinity,
    size.height ? inner.height / size.height : Infinity,
  )
  const scale = (Number.isFinite(fit) && fit > 0 ? fit : 1) * zoom
  const origin = center ?? { x: size.x + size.width / 2, y: size.y + size.height / 2 }
  const left = width / 2 - origin.x * scale,
    top = height / 2 - origin.y * scale
  const screen = camera?.screen ?? (({ x, y }: Vector2D) => ({ x: left + x * scale, y: top + y * scale }))
  return {
    inverse: camera?.inverse ?? `scale(${1 / scale}) translate(${-left} ${-top})`,
    transform: camera?.transform ?? `translate(${left} ${top}) scale(${scale})`,
    world: (x = width / 2, y = height / 2) => ({ x: (x - left) / scale, y: (y - top) / scale }),
    at(point: Vector2D) {
      const { x, y } = screen(point)
      return x < inset - 0.01 || y < inset - 0.01 || x > width - inset + 0.01 || y > height - inset + 0.01
        ? 'display:none'
        : style({ x, y })
    },
    flag(point: Vector2D) {
      const edge = edgePoint2D(inner, { x: width / 2, y: height / 2 }, screen(point))
      return { style: style(edge), rotation: edge.inside ? undefined : (edge.angle * 180) / Math.PI }
    },
  }
}
