export type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>
export const box = (x: number, y: number, w: number, h = w) => ({
  left: x - w / 2,
  right: x + w / 2,
  top: y - h / 2,
  bottom: y + h / 2,
})
export const clear = (a: Box, b: Box, gap = 8) =>
  a.left >= b.right + gap || b.left >= a.right + gap || a.top >= b.bottom + gap || b.top >= a.bottom + gap
export type Stage = {
  bounds: Box
  controls: Box[]
  x: number
  y: number
  size: number
  radius: number
  measure: (text: string) => { width: number; height: number }
  more: (name: string, count: number) => string
}

export function badge(
  x: number,
  y: number,
  angle: number,
  radius: number,
  size: number,
  length: number,
  free: (area: Box) => boolean,
) {
  const horizontal = Math.cos(angle),
    vertical = Math.sin(angle)
  const cx = x + radius * horizontal,
    cy = y + radius * vertical
  const half = size / 2 + 6
  const wings: number[] = []
  let area = box(cx, cy, 2 * half)
  if (!free(area)) return
  for (const side of [-1, 1]) {
    const end = half + length
    const tip = box(cx - side * vertical * end, cy + side * horizontal * end, 12)
    const both = {
      left: Math.min(area.left, tip.left),
      right: Math.max(area.right, tip.right),
      top: Math.min(area.top, tip.top),
      bottom: Math.max(area.bottom, tip.bottom),
    }
    if (free(both)) {
      area = both
      wings.push(side)
    }
  }
  if (wings.length) return { cx, cy, length, wings, area, angle }
}

export function findTag(
  stage: Stage,
  mark: { cx: number; cy: number; angle: number; name: string },
  free: (area: Box) => boolean,
) {
  const { width, height } = stage.measure(mark.name)
  for (const gap of [14, 22, 32]) {
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.57, -1.57, 2, -2, Math.PI]) {
      const angle = mark.angle + turn
      const dx = Math.cos(angle),
        dy = Math.sin(angle)
      const distance = Math.min(
        ((stage.size + width) / 2 + gap) / Math.abs(dx),
        ((stage.size + height) / 2 + gap) / Math.abs(dy),
      )
      const tag = box(mark.cx + dx * distance, mark.cy + dy * distance, width, height)
      if (free(tag)) return tag
    }
  }
}

export function ringControls(node: HTMLElement) {
  return Array.from(
    node.parentElement!.parentElement!.querySelectorAll('button,.hud .chip,.popups .popup,.replay-bar,.hit-mark'),
    (el) => el.getBoundingClientRect(),
  )
}
export function watchHits(node: HTMLElement, draw: () => void) {
  const observer = new MutationObserver((changes) => {
    if (
      changes.some((change) =>
        [...change.addedNodes, ...change.removedNodes].some(
          (child) => child instanceof Element && (child.matches('.hit-mark') || child.querySelector('.hit-mark')),
        ),
      )
    )
      draw()
  })
  observer.observe(node.parentElement!, { subtree: true, childList: true })
  return () => observer.disconnect()
}
