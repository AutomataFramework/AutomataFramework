import { noticeRoom, type Host } from '@automataframework/shell/kit'
export function tipRoom(shell: Element, node: HTMLElement, { parts, hints }: Host) {
  const area = shell.getBoundingClientRect()
  const blockers = Array.from(shell.querySelectorAll('.touch .pad,.hud .chip,.hud button,.captions .caption'), (one) =>
    one.getBoundingClientRect(),
  )
  const point = parts.playerPosition.get()
  const { canvas, scale, view } = hints.view()
  const x = point ? canvas.left + (point.x - view.left) * scale : 0
  const y = point ? canvas.top + (point.y - view.top) * scale : 0
  const player = point ? { left: x - 22, right: x + 22, top: y - 22, bottom: y + 22 } : undefined
  const spot = noticeRoom(area, blockers, player, node.getBoundingClientRect(), false, false, true)
  return spot ? { left: spot.x - area.left, top: spot.y - area.top } : undefined
}
