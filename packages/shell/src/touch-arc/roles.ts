import { distance2D, type Hint } from '@automataframework/core'
import { gapBetween, type Rect } from '../touch-layout/places.ts'

export type Offer = { verb: string; target?: string | undefined }

export function interaction(hints: readonly Hint[]): Offer | undefined {
  const hint = hints.find((one) => one.lit) ?? hints[0]
  if (hint) return { verb: hint.label, target: hint.thing }
}

export function role(action: string, quick: boolean, offer: Offer | undefined) {
  if (action === 'jump') return 'jump'
  if (action === 'wheel' && quick) return 'quick'
  if (action === 'use' && offer) return 'interact'
  return 'extra'
}

// An extra keeps its declared home unless it meets the cluster. The nearest free
// square is aligned with its home or an obstacle edge on each axis.
export function clearPlace(home: Rect, bounds: Rect, obstacles: Rect[]) {
  for (const size of [home.right - home.left, 44]) {
    const across = [home.left, bounds.left, bounds.right - size]
    const down = [home.top, bounds.top, bounds.bottom - size]
    for (const other of obstacles) {
      across.push(other.right + 12, other.left - size - 12)
      down.push(other.bottom + 12, other.top - size - 12)
    }
    let distance = Infinity
    let best: Rect | undefined
    for (const left of across) {
      if (left < bounds.left || left + size > bounds.right) continue
      for (const top of down) {
        if (top < bounds.top || top + size > bounds.bottom) continue
        const rect = { left, top, right: left + size, bottom: top + size }
        const move = distance2D({ x: left, y: top }, { x: home.left, y: home.top })
        if (move < distance && obstacles.every((other) => gapBetween(rect, other) >= 12)) {
          best = rect
          distance = move
        }
      }
    }
    if (best) return best
  }
  return home
}
