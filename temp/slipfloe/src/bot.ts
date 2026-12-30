import { type Entity, distance2D, position2D, randomInteger } from '@automataframework/core'
import { tileAt } from './ice.ts'
import { type Play, ice, middle, penguin } from './state.ts'

/** What the second penguin wants when you play alone: safe ice first, then a clear run at you. */
export function think(simulation: Play, entity: Entity, own: { charge: number; patience: number }) {
  const at = entity.get(position2D)!
  const rival = [...simulation.query(penguin, position2D)].find((one) => one.get(penguin)!.place === 0)
  const target = rival?.get(position2D) ?? middle
  const toward = (goal: { x: number; y: number }) => ({ x: (goal.x - at.x) / 12, y: (goal.y - at.y) / 12 })
  const ahead = { x: at.x + (at.x - middle.x) * 0.18, y: at.y + (at.y - middle.y) * 0.18 }
  const safe = tileAt(simulation.game, at) === ice && tileAt(simulation.game, ahead) === ice
  if (!safe) return { push: toward(middle), slide: false }
  const near = distance2D(at, target) < 95
  if (own.charge === 0) own.patience = randomInteger(simulation.state, 16, 34)
  return { push: toward(target), slide: near && own.charge < own.patience }
}
