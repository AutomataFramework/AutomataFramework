import type { Host } from '../host/host.ts'

export function centerOf(
  bounds: DOMRect,
  player: ReturnType<Host['parts']['playerPosition']['get']>,
  hints: Pick<Host['hints'], 'view' | 'toPage'>,
) {
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  const { view, canvas, scale } = hints.view()
  const point = player ?? { x: view.left + (x - canvas.left) / scale, y: view.top + (y - canvas.top) / scale }
  const page = hints.toPage(point)
  return page.visible ? { point, x: page.x, y: page.y } : { point, x, y }
}
