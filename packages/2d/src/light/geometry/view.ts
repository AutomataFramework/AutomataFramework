import { length2D, type Vector2D, type View } from '@automataframework/core'
import type { Source } from '../model/sources.ts'

export function distance({ x, y }: Vector2D, box: View) {
  return Math.max(0, box.left - x, x - box.right) ** 2 + Math.max(0, box.top - y, y - box.bottom) ** 2
}

export function reaches(light: Source, view: View) {
  if (!('radius' in light)) return true
  const nearest = distance(light, view)
  const squared = light.radius ** 2
  if (nearest > squared) return false
  if (nearest === 0 || light.type === 'point') return true

  // On each side of the view, clip the segment to the disc. The best angle is at an
  // endpoint or where the centre ray crosses the segment.
  const angle = (light.direction * Math.PI) / 180
  const cosine = Math.cos(angle),
    sine = Math.sin(angle)
  const threshold = Math.cos((light.outerAngle * Math.PI) / 360)
  const left = view.left - light.x,
    right = view.right - light.x
  const top = view.top - light.y,
    bottom = view.bottom - light.y
  function side(offset: number, from: number, to: number, normal: number, along: number) {
    const remaining = squared - offset * offset
    if (remaining < 0) return false
    const span = Math.sqrt(remaining)
    const first = Math.max(from, -span),
      last = Math.min(to, span)
    if (first > last) return false
    const inside = (at: number) => offset * normal + at * along >= threshold * length2D({ x: offset, y: at })
    const travel = offset / normal
    return inside(first) || inside(last) || (travel > 0 && travel * along >= first && travel * along <= last)
  }
  return (
    side(left, top, bottom, cosine, sine) ||
    side(right, top, bottom, cosine, sine) ||
    side(top, left, right, sine, cosine) ||
    side(bottom, left, right, sine, cosine)
  )
}
