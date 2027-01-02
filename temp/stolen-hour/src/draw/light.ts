import { drawLight2D } from '@automataframework/2d/light'
import { type Renderer, clamp, flagOf, gameTick, position2D, sine } from '@automataframework/core'
import { midnight } from '../evening.ts'
import { type Look, detective } from '../things.ts'
import { centre, lamps } from '../town.ts'

const part = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16)
const between = (from: string, to: string, share: number) =>
  `#${[1, 3, 5]
    .map((at) =>
      Math.round(part(from, at) + (part(to, at) - part(from, at)) * share)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

/** Windows and other lights that burn all evening. */
const windows = [
  { x: 100, y: 128, radius: 78 },
  { x: 392, y: 128, radius: 92 },
  { x: 88, y: 392, radius: 74 },
  { x: 416, y: 408, radius: 84 },
  { x: 772, y: 188, radius: 72 },
  { x: 812, y: 440, radius: 96 },
]

/** The sun goes down over the first half of the evening, and the lamps come up as Marla reaches them. */
export function lightTown(simulation: Look, renderer: Renderer) {
  const { game } = simulation
  const now = gameTick(simulation) + renderer.tickProgress
  const night = clamp(game.time / (midnight * 0.55))
  const ringing = game.rungAt ? clamp((now - game.rungAt) / 90) : 0
  const none = { x: 0, y: 0 }
  drawLight2D(
    renderer,
    {
      id: 'sky',
      type: 'ambient',
      colour: between('#ffc9b4', '#8f9cff', night),
      intensity: 0.92 - night * 0.3 + ringing * 0.25,
    },
    none,
  )
  const point = (id: string, at: { x: number; y: number }, colour: string, intensity: number, radius: number) =>
    drawLight2D(renderer, { id, type: 'point', colour, intensity, radius, softness: 6, castsShadow: false }, at)
  for (const [index, { x, y, radius }] of windows.entries())
    point(`window-${index}`, { x, y }, '#ffb868', 0.35 + night * 0.45, radius)
  for (const { id, column, row } of lamps) {
    if (!game.lamps.includes(id)) continue
    const { x, y } = centre(column, row)
    point(id, { x, y: y - 14 }, '#ffc878', 0.5 + night * 0.6 + sine(now / 7 + column) * 0.03, 104)
  }
  if (game.rungAt) point('tower', { x: 256, y: 90 }, '#ffdc96', ringing * 1.2, 190)
  const lantern = flagOf(game.rules, 'equip.hand.lantern')
  for (const entity of simulation.query(detective, position2D)) {
    const { x, y } = entity.get(position2D)!
    point(
      `detective-${entity.get(detective)!.player}`,
      { x, y: y - 8 },
      '#ffe2b0',
      lantern ? 0.62 : 0.28 + night * 0.1,
      lantern ? 112 : 54,
    )
  }
}
