import { clamp } from '@automataframework/core'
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

export function findTag(
  stage: Stage,
  mark: { cx: number; cy: number; angle: number; name: string; wings: { side: number; length: number }[] },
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
  const wing = mark.wings.toSorted((a, b) => b.length - a.length)[0]!
  const angle = mark.angle + (wing.side * Math.PI) / 2
  const dx = Math.cos(angle),
    dy = Math.sin(angle)
  for (const gap of [10, 16]) {
    const distance = stage.size / 2 + wing.length + gap + Math.min(width / 2 / Math.abs(dx), height / 2 / Math.abs(dy))
    const tag = box(mark.cx + dx * distance, mark.cy + dy * distance, width, height)
    if (free(tag)) return tag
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

export function ringStage(
  node: HTMLElement,
  bounds: DOMRect,
  x: number,
  y: number,
  size: number,
  ruler: HTMLElement,
  more: Stage['more'],
): Stage {
  return {
    bounds,
    controls: ringControls(node),
    x,
    y,
    size,
    more,
    radius: clamp(Math.min(bounds.width, bounds.height) / 3, 72, 124),
    measure(text) {
      ruler.textContent = text
      return ruler.getBoundingClientRect()
    },
  }
}
