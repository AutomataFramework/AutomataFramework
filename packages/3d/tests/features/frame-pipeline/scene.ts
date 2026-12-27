import { hostOf } from '@automataframework/core'
import { fixtureRenderer } from '../../lib/renderer.ts'
import type { Game } from '@automataframework/core'
import { camera, drawBox, drawFigure } from '../../../src/index.ts'
import { clips, pose, rig, spawnFigure, stepFigures } from '../../../src/scene.ts'

export const game: Game<number> = {
  traits: [rig, pose, clips],
  init(_, world) {
    spawnFigure(world, 'hero')
    stepFigures(world)
    return 17
  },
  update: (state) => state,
  draw({ world }) {
    camera(fixtureRenderer(hostOf(world)), {
      position3D: { x: 0, y: 1, z: 3.5 },
      target3D: { x: 0, y: 1, z: 0 },
      near: 0.5,
      far: 12,
    })
    drawFigure(fixtureRenderer(hostOf(world)), 'hero', world.queryFirst(pose)!.get(pose)!, { owner: 82 })
    drawBox(fixtureRenderer(hostOf(world)), {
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
