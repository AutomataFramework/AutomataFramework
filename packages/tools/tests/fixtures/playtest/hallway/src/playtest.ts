import type { PlaytestProbe } from '@automataframework/tools'
import type { Hallway } from './game.ts'

export const probe: PlaytestProbe<Hallway> = {
  progress: ({ game, tick }) => tick / (game.mode === 'empty' ? 1200 : 3600),
  vitality: ({ game }) => game.health,
  reward: ({ game }) => game.distance,
  place: ({ game, tick }) => ({ position2D: { x: game.mode === 'empty' ? tick / 60 : game.distance, y: 0 } }),
  hazards: ({ game }) =>
    game.mode === 'snowball' ? [{ id: 'chaser', position2D: { x: game.chaser, y: 0 }, radius: 1 }] : [],
  evasive: ['jump'],
}
