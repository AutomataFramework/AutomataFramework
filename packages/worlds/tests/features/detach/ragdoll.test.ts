import { expect, test } from 'bun:test'
import { createEngine, createSimulation, hostOf, step } from '@automataframework/core'
import { clips, giveFigures, pose, rig, spawnFigure } from '@automataframework/3d/scene'
import { loadPhysics3D, physicsModule3D, readRagdoll3D } from '@automataframework/physics'
import { detachPart3D } from '../../../src/index.ts'
import { syncRagdollFigure } from '../../../src/play.ts'
import { actor, origin, rotation3D } from '../../lib/detachment.ts'

test('a detached figure follows the root body without restarting its impulse', async () => {
  const builder = createEngine()
    .traits(rig, pose, clips)
    .add(physicsModule3D(await loadPhysics3D()))
  detachPart3D(builder)
  const { plan, content } = await builder.build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  giveFigures(new Map([[actor.id, actor]]), hostOf(simulation.state))
  const entity = spawnFigure(simulation.entities, actor.id)
  detachPart3D(simulation, actor.id, 'glove')
  const follow = () =>
    syncRagdollFigure(
      simulation,
      entity,
      [{ bone: 'arm', shape: { shape: 'sphere', radius: 0.2 }, mass: 1 }],
      [{ bone: 'arm', position3D: { ...origin, y: 2 }, rotation: rotation3D }],
      { ...origin, y: -1 },
      { ...origin, x: 3 },
    )
  follow()
  expect(entity.get(pose)!.root[13]).toBe(1)
  step(simulation, [])
  follow()
  const first = entity.get(pose)!.root[12]!
  expect(first).toBeGreaterThan(0)
  step(simulation, [])
  follow()
  const bodies = readRagdoll3D(simulation, actor.id)
  expect(bodies).toHaveLength(1)
  expect(entity.get(pose)!.root[12]).toBeCloseTo(first * 2)
  expect(entity.get(pose)!.root[13]).toBeCloseTo(bodies[0]!.position3D.y - 1)
})
