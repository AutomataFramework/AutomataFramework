import { length2D } from '@automataframework/core'
/** A stick's push from where a finger is: `dx`, `dy` from the stick's middle, as a share of its radius, at most 1 long. */
export function stickPush(dx: number, dy: number, radius: number): [number, number] {
  const x = dx / radius
  const y = dy / radius
  const length = length2D({ x, y })
  if (length < 0.2) return [0, 0]
  return length > 1 ? [x / length, y / length] : [x, y]
}
