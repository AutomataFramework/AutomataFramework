import { presentationFlag, sharedMap, type Module } from '@automataframework/core'

export const showStars = presentationFlag({ id: 'score:stars', label: 'stars', help: 'starsHelp', default: true })
const score = sharedMap('score:run', { points: 0 })
export const survival: Module = {
  name: 'score',
  presentationFlags: [showStars],
  build(engine) {
    engine.shared(score).systems({
      onTick: [
        (simulation) => {
          const run = simulation.shared(score)
          run.setKey('points', run.get().points + 1)
        },
      ],
    })
  },
}
