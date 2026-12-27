import type { Game } from '@automataframework/core'
import {
  spawnFigure,
  playClip3D,
  stepFigures,
  rig,
  clips,
  pose,
  jointWorld,
  type Figure,
} from '@automataframework/3d/scene'

export const game: Game<{ score: number }> = {
  traits: [rig, pose, clips],
  init(_, world) {
    playClip3D(world, spawnFigure(world, 'bendy'), 'wave')
    return { score: 0 }
  },
  update(state) {
    let figure: Figure | undefined
    stepFigures(state.world, (_, loaded) => {
      figure = loaded
      return []
    })
    const { matrices } = state.world.queryFirst(pose)!.get(pose)!
    const hand = jointWorld(figure!.rig, matrices, 'handRight', new Float32Array(16))
    if (hand[13]! > 1.25) state.game.score = 1
    return state
  },
}
