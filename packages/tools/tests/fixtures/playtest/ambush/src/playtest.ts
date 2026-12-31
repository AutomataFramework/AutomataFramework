import type { PlaytestProbe } from '@automataframework/tools'
import type { Ambush } from './game.ts'

export const probe: PlaytestProbe<Ambush> = {
  progress: ({ tick }) => tick / 180,
  vitality: ({ outcome }) => Number(outcome !== 'lose'),
  reward: ({ outcome }) => Number(outcome === 'win'),
  place: ({ game, tick }) => ({ position2D: { x: 0, y: tick < game.jumpUntil ? -20 : 0 } }),
  hazards({ game }) {
    if (game.mode === 'pit' && game.gap < 100)
      return [-1, 1].map((side) => ({ id: 'wall' + side, position2D: { x: side * game.gap, y: 0 }, radius: 2 }))
    return game.shot === null ? [] : [{ id: 'shot', position2D: { x: game.shot, y: 0 }, radius: 2 }]
  },
  view2D: () => ({ left: -90, right: 90, top: -50, bottom: 50 }),
  evasive: ['jump'],
}
