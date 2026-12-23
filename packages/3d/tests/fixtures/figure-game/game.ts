import type { Game } from '@automataframework/core'
import {
  spawnFigure3D,
  playClip3D,
  stepFigures3D,
  rig3D,
  clips3D,
  pose3D,
  jointWorld3D,
  type Figure3D,
} from '@automataframework/3d/scene'

export const game: Game<{ score: number }> = {
  traits: [rig3D, pose3D, clips3D],
  init(_, world) {
    playClip3D(world, spawnFigure3D(world, 'bendy'), 'wave')
    return { score: 0 }
  },
  update(state) {
    let figure: Figure3D | undefined
    stepFigures3D(state.world, (_, loaded) => {
      figure = loaded
      return []
    })
    const { matrices } = state.world.queryFirst(pose3D)!.get(pose3D)!
    const hand = jointWorld3D(figure!.rig, matrices, 'handRight', new Float32Array(16))
    if (hand[13]! > 1.25) state.game.score = 1
    return state
  },
}
