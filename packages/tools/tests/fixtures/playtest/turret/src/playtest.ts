import type { PlaytestProbe } from '@automataframework/tools'
import type { Turret } from './game.ts'

export const probe: PlaytestProbe<Turret> = {
  progress: ({ game }) => game.score / (game.mode === 'healthy' ? 4 : 180),
  vitality: ({ game }) => game.health,
  reward: ({ game }) => game.score,
  place: ({ game }) => ({ position2D: { x: game.x, y: game.y } }),
  hazards: ({ game }) => [{ id: 'enemy', position2D: { x: game.enemy, y: 0 }, radius: 5 }],
  risks: ({ game }) => [{ position2D: { x: game.enemy, y: 0 } }],
  evasive: ['fire'],
}
