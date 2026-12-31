import { distance2D } from '@automataframework/core'
import type { Host } from '@automataframework/shell/kit'

export function place(stage: HTMLElement, host: Host) {
  const box = stage.getBoundingClientRect()
  const { canvas, scale, view } = host.hints.view()
  const player = host.parts.playerPosition.get()
  const obstacles = Array.from(
    stage
      .closest('.automata-shell')
      ?.querySelectorAll('.pad, [data-quick], [data-part=interact], [data-part=system-bar]') ?? [],
    (node) => {
      const rect = node.getBoundingClientRect()
      return {
        x: rect.x + rect.width / 2 - box.x,
        y: rect.y + rect.height / 2 - box.y,
        radius: Math.max(rect.width, rect.height) / 2,
      }
    },
  )
  obstacles.push(
    player
      ? {
          x: canvas.left + (player.x - view.left) * scale - box.x,
          y: canvas.top + (player.y - view.top) * scale - box.y,
          radius: 20,
        }
      : { x: box.width / 2, y: box.height / 2, radius: 20 },
  )
  const { width, height } = box
  for (const radius of [124, 102, 82]) {
    let best = Infinity,
      choice
    for (let x = radius + 4; x <= width - radius - 4; x += 8)
      for (let y = radius + 4; y <= height - radius - 4; y += 8) {
        const distance = distance2D({ x, y }, { x: width / 2, y: height / 2 })
        if (distance < best && obstacles.every((o) => distance2D({ x, y }, o) >= o.radius + radius + 8)) {
          best = distance
          choice = { x, y, radius }
        }
      }
    if (choice) return choice
  }
  return { x: width / 2, y: height / 2, radius: 82 }
}
