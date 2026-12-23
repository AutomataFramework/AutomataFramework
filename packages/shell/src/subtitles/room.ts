import type { Host } from '../host/host.ts'

export function subtitleRoom(
  layer: Element,
  box: HTMLElement,
  player: { x: number; y: number } | undefined,
  hints: Host['hints'],
) {
  const area = layer.getBoundingClientRect()
  const rect = box.getBoundingClientRect()
  let bottom = 8
  const obstacles = Array.from(layer.querySelectorAll('.touch .pad, .signpost'), (element) =>
    element.getBoundingClientRect(),
  ).toSorted((a, b) => b.bottom - a.bottom)
  for (const obstacle of obstacles) {
    if (
      obstacle.right + 6 > rect.left &&
      obstacle.left - 6 < rect.right &&
      obstacle.bottom > area.bottom - rect.height - bottom - 6
    )
      bottom = Math.max(bottom, area.bottom - obstacle.top + 8)
  }
  if (player && area.height <= 260) {
    const { x, y, visible } = hints.toPage(player)
    if (
      visible &&
      x + 22 > rect.left &&
      x - 22 < rect.right &&
      y + 22 > area.bottom - bottom - rect.height &&
      y - 12 < area.bottom - bottom
    )
      bottom = Math.max(bottom, area.bottom - y + 12)
  }
  let topLimit = 8
  for (const node of layer.querySelectorAll('.hud .chip,.hud .pausebtn,.hud .select-pair')) {
    const chip = node.getBoundingClientRect()
    if (
      chip.width &&
      chip.top < area.top + area.height / 2 &&
      chip.right > rect.left &&
      chip.left < rect.right &&
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      topLimit = Math.max(topLimit, chip.bottom - area.top + 8)
  }
  return { bottom, fits: bottom + rect.height <= area.height - topLimit }
}
