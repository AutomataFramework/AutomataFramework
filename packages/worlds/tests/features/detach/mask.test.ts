import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  drawFrame,
  hostOf,
  openRenderer,
  rendererHost,
  restoreState,
  serialize,
} from '@automataframework/core'
import { clips, giveFigures, pose, registerFigure, rig, spawnFigure } from '@automataframework/3d/scene'
import { loadPhysics3D, physicsModule3D } from '@automataframework/physics'
import { commands3D } from '../../../../3d/src/draw/commands.ts'
import { drawFigure, draws } from '../../../../3d/src/figure-draw/submit.ts'
import { liveFigures3D } from '../../../../3d/src/figure-draw/prepare.ts'
import { visibility } from '../../../../3d/src/figure-draw/parts/mask.ts'
import { batchStore3D } from '../../../../3d/src/geometry/batches.ts'
import { mesh, cloud, pose as rest } from '../../../../3d/tests/features/figure-live/parts.ts'
import { actor } from '../../lib/detachment.ts'
import { detachPart3D } from '../../../src/index.ts'
import { loose } from '../../../src/loose/world.ts'

test('a restored mask keeps the cap, hides mesh and cloud points and leaves loose bodies behind', async () => {
  const builder = createEngine()
    .traits(rig, pose, clips)
    .shared(commands3D)
    .add(physicsModule3D(await loadPhysics3D()))
  detachPart3D(builder)
  const { plan, content } = await builder.build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const owner = rendererHost(renderer)
  const live = liveFigures3D(owner, batchStore3D(), draws(owner))
  try {
    giveFigures(new Map([[actor.id, actor]]), hostOf(simulation.state))
    spawnFigure(simulation.entities, actor.id)
    registerFigure(
      renderer,
      actor.id,
      [
        { ...mesh, regions: Uint8Array.of(37, 5, 5) },
        { ...cloud, regions: Uint8Array.of(37) },
        { ...mesh, capFor: 37 },
      ],
      actor.rig,
    )
    const cap = draws(owner).get(actor.id)!.parts[2]!
    const commands = renderer.shared(commands3D)
    const intact = structuredClone(serialize(simulation))
    function parts(index: number) {
      const { shape } = commands.pool[index]!
      if (typeof shape !== 'object' || !('parts' in shape)) throw Error('Missing figure')
      return shape.parts
    }
    function show(material?: string) {
      commands.count = 0
      drawFrame(simulation, renderer, 0)
      drawFigure(renderer, actor.id, rest, { owner: 12, ...(material && { material }) })
      return parts(0)
    }
    expect(show()).not.toContain(cap)
    detachPart3D(simulation, actor.id, 'glove')
    const saved = structuredClone(serialize(simulation))
    for (const material of ['skin', 'eyes']) {
      expect(show(material)).toContain(cap)
      expect(commands.pool[0]!.placement.material).toBe(material)
    }
    const attached = show()
    expect(attached).toHaveLength(2)
    expect(attached[1]).toBe(cap)
    expect(visibility.get(attached[0]!)?.bytes).toEqual(Uint8Array.of(0, 1, 1))
    renderer.shared(loose).world!.draw(renderer)
    expect(parts(1)).toHaveLength(2)
    expect(visibility.get(parts(1)[0]!)?.bytes).toEqual(Uint8Array.of(1, 0, 0))
    expect(commands.count).toBe(10)
    expect(restoreState(intact, simulation).ok).toBe(true)
    expect(show()).not.toContain(cap)
    expect(restoreState(saved, simulation).ok).toBe(true)
    expect(show()[1]).toBe(cap)
    expect(renderer.shared(loose).world!.bodies.size).toBe(0)
  } finally {
    live.close()
    plan.destroy()
  }
})
