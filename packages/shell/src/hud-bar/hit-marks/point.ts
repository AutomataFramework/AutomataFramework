import { clamp, type Feedback } from '@automataframework/core'
import type { Host } from '../../host/host.ts'

export function hitPoint(
  hit: Extract<Feedback, { type: 'hit' }> | undefined,
  player: ReturnType<Host['parts']['playerPosition']['get']>,
  box: DOMRect,
  toPage: Host['hints']['toPage'],
) {
  const position = hit?.position3D ?? hit?.position2D ?? player
  const page = position && toPage(position)
  const at = page ? { x: page.x - box.left, y: page.y - box.top } : { x: box.width / 2, y: box.height / 2 }
  return hit ? at : { x: clamp(at.x, 44, box.width - 44), y: clamp(at.y, 44, box.height - 44) }
}
