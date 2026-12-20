import type { Host } from '../host/host.ts'

export function subtitleRoom(
  shell: Element,
  box: HTMLElement,
  player: { x: number; y: number } | undefined,
  hints: Host['hints'],
) {
  const area = shell.getBoundingClientRect()
  const rect = box.getBoundingClientRect()
  let bottom = 8
  const pads = Array.from(shell.querySelectorAll('.touch .pad'), (pad) => pad.getBoundingClientRect()).toSorted(
    (a, b) => b.bottom - a.bottom,
  )
  for (const pad of pads) {
    if (pad.right + 6 > rect.left && pad.left - 6 < rect.right && pad.bottom > area.bottom - rect.height - bottom - 6)
      bottom = Math.max(bottom, area.bottom - pad.top + 8)
  }
  if (player && area.height <= 260) {
    const { canvas, view, scale } = hints.view()
    const x = canvas.left + (player.x - view.left) * scale
    const y = canvas.top + (player.y - view.top) * scale
    if (
      x + 22 > rect.left &&
      x - 22 < rect.right &&
      y + 22 > area.bottom - bottom - rect.height &&
      y - 12 < area.bottom - bottom
    )
      bottom = Math.max(bottom, area.bottom - y + 12)
  }
  let topLimit = 8
  for (const node of shell.querySelectorAll('.hud .chip,.hud .pausebtn,.hud .select-pair')) {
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
