import { distance2D, type Hint } from '@automataframework/core'
import { gapBetween, type Rect } from '../touch-layout/places.ts'

export type Offer = { verb: string; target?: string | undefined }

export function interaction(hints: readonly Hint[]): Offer | undefined {
  const hint = hints.find((one) => one.lit) ?? hints[0]
  if (hint) return { verb: hint.label, target: hint.thing }
}

// Holds and games with Next keep the action row even with a single choice in reach.
export function offerFor(hints: readonly Hint[], controls: readonly { id: string }[]) {
  if (hints.length === 1 && hints[0]?.hold === undefined && !controls.some((row) => row.id === 'next'))
    return interaction(hints)
}

export function role(action: string, quick: boolean, offer: Offer | undefined) {
  if (action === 'jump') return 'jump'
  if (action === 'wheel' && quick) return 'quick'
  if (action === 'use' && offer) return 'interact'
  return 'extra'
}

// The arc keeps its full footprint. Only standard extra buttons can shrink to 44px.
export function clearPlace(home: Rect, bounds: Rect, obstacles: Rect[], shrink = true) {
  const sizes = [[home.right - home.left, home.bottom - home.top] as const]
  if (shrink) sizes.push([44, 44])
  for (const [width, height] of sizes) {
    const across = [home.left, bounds.left, bounds.right - width]
    const down = [home.top, bounds.top, bounds.bottom - height]
    for (const other of obstacles) {
      across.push(other.right + 12, other.left - width - 12)
      down.push(other.bottom + 12, other.top - height - 12)
    }
    let distance = Infinity
    let best: Rect | undefined
    for (const left of across) {
      if (left < bounds.left || left + width > bounds.right) continue
      for (const top of down) {
        if (top < bounds.top || top + height > bounds.bottom) continue
        const rect = { left, top, right: left + width, bottom: top + height }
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
