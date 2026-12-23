import { hostOf } from '@automataframework/core'
import { fixtureRenderer } from '../../lib/renderer.ts'
import type { Game } from '@automataframework/core'
import { camera3D, drawBox3D, drawFigure3D } from '../../../src/index.ts'
import { clips3D, pose3D, rig3D, spawnFigure3D, stepFigures3D } from '../../../src/scene.ts'

export const game: Game<number> = {
  traits: [rig3D, pose3D, clips3D],
  init(_, world) {
    spawnFigure3D(world, 'hero')
    stepFigures3D(world)
    return 17
  },
  update: (state) => state,
  draw({ world }) {
    camera3D(fixtureRenderer(hostOf(world)), {
      position3D: { x: 0, y: 1, z: 3.5 },
      target3D: { x: 0, y: 1, z: 0 },
      near: 0.5,
      far: 12,
    })
    drawFigure3D(fixtureRenderer(hostOf(world)), 'hero', world.queryFirst(pose3D)!.get(pose3D)!, { owner: 82 })
    drawBox3D(fixtureRenderer(hostOf(world)), {
      position3D: { x: 0, y: 1, z: -1 },
      scale3D: { x: 10, y: 6, z: 0.25 },
      color: '#42a0c8',
      owner: 4097,
    })
  },
}
export function owners(owner: Uint16Array) {
  return [owner[90 * 320 + 187], owner[90 * 320 + 20]]
}
