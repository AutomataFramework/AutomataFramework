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
  const center = page.visible ? { x: page.x, y: page.y } : { x, y }
  const origin = Object.defineProperty({ ...point }, 'project', {
    value: (place: Parameters<typeof hints.toPage>[0]) => {
      const target = hints.toPage(place)
      return { x: target.x - center.x, y: target.y - center.y }
    },
  })
  return { point: origin, ...center }
}
