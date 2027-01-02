import { drawLight2D } from '@automataframework/2d/light'
import { type Renderer, clamp, position2D } from '@automataframework/core'
import { door, savePoint } from '@automataframework/extensions/levels'
import { jelly, keeper, lastBell, pearl } from '../things.ts'
import { type Look, clock, moodNow } from './view.ts'

/** Each level has its own daylight. In the dark ones the keeper, the lamps and the jellies carry their own. */
export function lightCoast(simulation: Look, renderer: Renderer) {
  const { light, lantern } = moodNow(simulation)
  const { game } = simulation
  const now = clock(simulation, renderer)
  const home = game.homeAt ? clamp((now - game.homeAt) / 80) : 0
  const none = { x: 0, y: 0 }
  drawLight2D(renderer, { id: 'day', type: 'ambient', colour: light.colour, intensity: light.strength }, none)
  if (home) drawLight2D(renderer, { id: 'home', type: 'ambient', colour: '#ffe0b0', intensity: home * 0.7 }, none)
  const point = (id: string, at: { x: number; y: number }, colour: string, intensity: number, radius: number) =>
    drawLight2D(renderer, { id, type: 'point', colour, intensity, radius, softness: 6, castsShadow: false }, at)

  for (const entity of simulation.query(keeper, position2D)) {
    const { x, y } = entity.get(position2D)!
    const rung = clamp(1 - (now - entity.get(keeper)!.rungAt) / 40)
    if (lantern || rung) point('keeper', { x, y: y - 6 }, '#ffd9a0', lantern * 0.8 + rung * 0.7, 96 + rung * 130)
  }
  for (const [index, entity] of [...simulation.query(savePoint, position2D)].entries()) {
    if (!game.lamps.includes(`${game.levels.now}-${entity.get(savePoint)!.id}`)) continue
    const { x, y } = entity.get(position2D)!
    point(`lamp-${index}`, { x, y: y - 10 }, '#ffb35c', 0.5 + lantern * 0.7, 110)
  }
  for (const entity of simulation.query(door, position2D))
    if (entity.get(door)!.id === 'out') point('door', entity.get(position2D)!, '#ffd9a0', 0.4 + lantern * 0.7, 90)
  for (const entity of simulation.query(lastBell, position2D))
    point('bell', entity.get(position2D)!, '#ffd166', 1 + home * 2, 130 + home * 160)
  if (!lantern) return
  for (const [index, entity] of [...simulation.query(jelly, position2D)].entries())
    if (!entity.get(jelly)!.dry) point(`jelly-${index}`, entity.get(position2D)!, '#c77bff', 0.7 * lantern, 56)
  for (const [index, entity] of [...simulation.query(pearl, position2D)].entries())
    point(`pearl-${index}`, entity.get(position2D)!, '#ffc4de', 0.45 * lantern, 40)
}
