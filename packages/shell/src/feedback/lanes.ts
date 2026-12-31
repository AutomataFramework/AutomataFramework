import { clamp } from '@automataframework/core'
import type { Host } from '../host/host.ts'
import type { Rect } from '../touch-layout/places.ts'

export function playerBox(host: Host) {
  const point = host.parts.playerPosition.get()
  if (!point) return
  const { x, y, visible } = host.hints.toPage(point)
  if (visible) return new DOMRect(x - 22, y - 22, 44, 44)
}

function overlaps(first: Rect, second: Rect) {
  return (
    first.left < second.right && second.left < first.right && first.top < second.bottom && second.top < first.bottom
  )
}

export function remaining(sign: { at: number; ticks: number }, tick: number) {
  return sign.ticks > 0 ? clamp(1 - (tick - sign.at) / sign.ticks) : 0
}

// Prefer the CSS anchor. A moving player or a legacy slot can split a row into several gaps.
export function freeLane(lane: Rect, item: Rect, obstacles: Rect[], minimum: number) {
  const blocked = obstacles.filter((box) => overlaps(lane, box)).toSorted((a, b) => a.left - b.left)
  const wanted = item.right - item.left
  let best: { offset: number; width: number } | undefined
  let left = lane.left
  for (const box of [...blocked, { left: lane.right + 4, right: lane.right }]) {
    const width = Math.min(wanted, box.left - left - 4)
    const offset = clamp(item.left, left, box.left - 4 - width) - item.left
    if (
      width >= minimum &&
      (!best || width > best.width || (width === best.width && Math.abs(offset) < Math.abs(best.offset)))
    )
      best = { offset, width }
    left = Math.max(left, box.right + 4)
  }
  return best
}

export function captionPosition(
  lane: Rect,
  strip: Rect,
  controls: Rect[],
  player: Rect | undefined,
  safe: Pick<Rect, 'top' | 'bottom'>,
) {
  if (lane.top < safe.top) return
  const width = strip.right - strip.left
  const spot = freeLane(lane, strip, player ? [...controls, player] : controls, width)
  if (spot) return { x: spot.offset, y: 0 }
  if (!player || !overlaps(lane, player)) return
  for (const y of [player.top - 4 - lane.bottom, player.bottom + 4 - lane.top]) {
    const shifted = { left: lane.left, right: lane.right, top: lane.top + y, bottom: lane.bottom + y }
    if (shifted.top < safe.top || shifted.bottom > safe.bottom) continue
    const gap = freeLane(shifted, strip, controls, width)
    if (gap) return { x: gap.offset, y }
  }
}
