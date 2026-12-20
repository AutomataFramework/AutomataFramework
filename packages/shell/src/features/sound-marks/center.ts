import type { Host } from '../host/host.ts'

export function centerOf(bounds: DOMRect, { view, canvas, scale }: ReturnType<Host['hints']['view']>) {
  return {
    x: view.left + (bounds.x + bounds.width / 2 - canvas.left) / scale,
    y: view.top + (bounds.y + bounds.height / 2 - canvas.top) / scale,
  }
}
