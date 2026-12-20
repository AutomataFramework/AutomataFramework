import { expect, test } from 'bun:test'
import { release } from '@automataframework/core'
import { readGlb3D, resolveScene3D } from '@automataframework/3d/scene'
import { glb } from '../../../../3d/tests/lib/glb.ts'
import { addBody3D, addSceneBodies3D, bodyPosition3D, loadPhysics3D, removeBody3D } from '../../../src/index.ts'
import { fallingBox, point } from '../../lib/physics.ts'

test('PHY-70 a ball rests on the second primitive of a fixed glb mesh', async () => {
  const result = readGlb3D('crate.glb', glb())
  if (!result.ok) throw new Error(result.problems[0]!.message)
  const models = { crate: result.value }
  const box = fallingBox(await loadPhysics3D())
  try {
    box.run(() => {
      removeBody3D('floor')
      removeBody3D('box')
      const shapes = [{ shape: 'mesh' as const, model: 'crate' }]
      expect(() => addBody3D('bad', { type: 'dynamic', shapes }, point(0), undefined, models)).toThrow('fixed')
      expect(() => addBody3D('missing', { type: 'fixed', shapes }, point(0))).toThrow('crate')
      const scene = resolveScene3D({
        format: 1,
        kind: 'scene3D',
        id: 'test',
        objects: [
          { id: 'crate', position3D: { x: 0, y: -1, z: 1 }, components: { body3D: { type: 'fixed', shapes } } },
        ],
      })
      expect(() => addSceneBodies3D(scene)).toThrow('crate')
      addSceneBodies3D(scene, { models })
      expect(() => addSceneBodies3D(scene)).toThrow('crate')
      addBody3D('ball', { type: 'dynamic', shapes: [{ shape: 'sphere', radius: 0.25 }] }, point(2))
      box.advance(120)
      expect(bodyPosition3D('ball').y).toBeCloseTo(0.25, 2)
    })
  } finally {
    release(box.own)
  }
})
