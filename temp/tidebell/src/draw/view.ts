import { view2D } from '@automataframework/2d'
import { type Renderer, type SimulationView, gameTick, position2D } from '@automataframework/core'
import { type Voyage, eye, levelOf } from '../things.ts'
import { moods } from './moods.ts'

export type Look = SimulationView<Voyage>
export const levelNow = (simulation: Look) => levelOf(simulation.game.levels.now)
export const moodNow = (simulation: Look) => moods[levelNow(simulation).mood]
/** Ticks of play, smooth between them. */
export const clock = (simulation: Look, renderer: Renderer) => gameTick(simulation) + renderer.tickProgress
/** The surface now, smooth between ticks. */
export const surface = ({ game: { sea } }: Look, renderer: Renderer) => sea.y - sea.speed * (1 - renderer.tickProgress)

const middle = 120
/** What the screen shows of a plane that moves `parallax` as far as the camera, with a little to spare. */
export function planeView(simulation: Look, renderer: Renderer, parallax: number) {
  const { left, top, right, bottom } = view2D(renderer)
  const [one] = simulation.query(eye, position2D)
  const at = one?.get(position2D) ?? { x: middle, y: middle }
  const back = { x: (at.x - middle) * (1 - parallax), y: (at.y - middle) * (1 - parallax) }
  const spare = 10
  return {
    left: left - back.x - spare,
    top: top - back.y - spare,
    right: right - back.x + spare,
    bottom: bottom - back.y + spare,
  }
}

const part = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16)

/** Two colours mixed, as a hex colour. */
export function between(from: string, to: string, share: number) {
  return `#${[1, 3, 5]
    .map((at) =>
      Math.round(part(from, at) + (part(to, at) - part(from, at)) * share)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
/** A colour with an alpha, for shapes. */
export const thin = (hex: string, alpha: number) =>
  hex +
  Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0')
