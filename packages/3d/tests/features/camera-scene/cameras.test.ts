import { expect, test } from 'bun:test'
import { type Game, recordPlay, replayPlay, stick } from '@automataframework/core'
import {
  type RailCamera3D,
  type Rail3D,
  sceneKind3D,
  cameraComponents3D,
  sceneCameras3D,
  sceneRails3D,
  resolveScene3D,
  createRailCamera3D,
  updateRailCamera3D,
} from '../../../src/scene.ts'
import raw from '../../fixtures/three-cameras/scene.json' with { type: 'json' }
import { threeCameras } from '../../fixtures/three-cameras/scene.ts'

function ride(rail: Rail3D): Game<RailCamera3D> {
  return {
    init: () => createRailCamera3D(),
    update(state) {
      const target = { position3D: { x: stick('move')[0] * 12, y: 0, z: 0 } }
      updateRailCamera3D(state.game, { target }, rail, state.tick)
      return state
    },
  }
}
test('CAM-113 and CAM-115 opt in to the same cameras, rails and recorded ride in code and JSON', () => {
  expect(sceneKind3D().safeParse(raw).success).toBe(false)
  const schema = sceneKind3D({ components: cameraComponents3D })
  const code = resolveScene3D(threeCameras),
    json = resolveScene3D(schema.parse(raw))
  expect(threeCameras).toEqual(schema.parse(raw))
  expect(sceneCameras3D(json)).toEqual(sceneCameras3D(code))
  expect(sceneCameras3D(json).map((camera) => camera.id)).toEqual(['yard', 'hall', 'room'])
  expect(sceneRails3D(json)).toEqual(sceneRails3D(code))
  const rail = sceneRails3D(code)[0]!
  expect(rail.points3D[0]).toEqual({ x: 0, y: 3, z: 3 })
  const recording = recordPlay(ride(rail), { players: 1, seed: 17 })
  for (let tick = 0; tick < 120; tick++) recording.push([{ down: [], sticks: { move: [tick / 120, 0] } }])
  const play = recording.finish()
  expect(replayPlay(ride(sceneRails3D(json)[0]!), play).same).toBe(true)
})

test('CAM-112 fixed shots inherit the rail rotation and its parent transform', () => {
  const scene = resolveScene3D({
    format: 1,
    kind: 'scene3D',
    id: 'hall',
    objects: [
      { id: 'parent', position3D: { x: 3, y: 0, z: 0 }, rotation3D: { x: 0, y: 1, z: 0, w: 0 } },
      {
        id: 'track',
        parent: 'parent',
        rotation3D: { x: 0, y: 0, z: 1, w: 0 },
        components: {
          rail3D: {
            points3D: [
              { x: 1, y: 0, z: 0 },
              { x: 2, y: 0, z: 0 },
            ],
          },
        },
      },
    ],
  })
  const rail = sceneRails3D(scene)[0]!
  expect(rail.points3D[0]).toEqual({ x: 4, y: 0, z: 0 })
  const camera = createRailCamera3D()
  updateRailCamera3D(camera, { target: { position3D: { x: 4, y: 0, z: 0 } } }, rail, 0, { aim: 'fixed' })
  expect(camera.direction3D.z).toBe(1)
  expect(camera.up3D?.y).toBe(-1)
})
