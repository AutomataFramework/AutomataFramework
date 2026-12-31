import type { PlaytestProbe } from '@automataframework/tools'
import type { Orchard } from './game.ts'

export const probe: PlaytestProbe<Orchard> = {
  progress: ({ game }) => Math.min(1, game.score / 1000),
  reward: ({ game }) => game.score,
  vitality: ({ outcome }) => Number(outcome !== 'lose'),
  place: ({ game }) => ({ position2D: { x: game.x, y: 0 } }),
  hazards: ({ game, tick }) =>
    game.mode === 'dice'
      ? []
      : [
          {
            id: 'thorn',
            position2D: {
              x: game.mode === 'toothless' ? game.x : 45,
              y: game.mode === 'toothless' ? 0 : (90 - (tick % 90)) % 90,
            },
            radius: 10,
          },
        ],
  risks: () => [{ position2D: { x: 45, y: 0 } }],
  evasive: ['jump'],
}
