import { expect, test } from 'bun:test'
import { physicsComponents3D } from '../../../../physics/src/index.ts'
import { aimTargets3D, cameraComponents3D, resolveScene3D, sceneKind3D } from '../../../src/scene.ts'
import { range } from '../../fixtures/aim-range/scene.ts'
import raw from '../../fixtures/aim-range/scene.json' with { type: 'json' }

test('CAM-39 code and JSON targets keep resolved order, world positions and body paths', () => {
  const schema = sceneKind3D({ components: { ...cameraComponents3D, ...physicsComponents3D } }).schema
  for (const scene of [range, schema.parse(raw)]) {
    expect(aimTargets3D(resolveScene3D(scene))).toEqual([
      { id: 'right', position3D: { x: 4, y: 2, z: -10 }, radius: 1 },
      { id: 'middle', position3D: { x: 0, y: 2, z: -10 }, radius: 1 },
      { id: 'left', position3D: { x: -4, y: 2, z: -10 }, radius: 1, body: 'left' },
    ])
  }
  expect(cameraComponents3D.aimTarget3D.safeParse({ radius: 0 }).success).toBe(false)
})
