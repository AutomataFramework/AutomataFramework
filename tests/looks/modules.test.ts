import { expect, test } from 'bun:test'
import {
  projectView,
  referenceGraph,
  createEngine,
  createSimulation,
  coreKinds,
  sceneLighting,
  shared,
} from '@automataframework/core'
import { module2D } from '@automataframework/2d'
import { module3D } from '@automataframework/3d'
import { createLook, vintage } from '@automataframework/3d/look'

const shader = (name: string) => ({ name, inputs: [], parameters: [], features: [], build: () => ({ colour: {} }) })
test('both module orders register one pipeline kind and validate shader sources from either dimension', async () => {
  for (const reverse of [false, true]) {
    const modules = [
      module2D({ shaders: [shader('chalk')] }),
      module3D({ looks: [createLook(vintage)], shaders: [shader('brick')] }),
    ]
    // oxlint-disable-next-line no-await-in-loop -- verify each independent plan in turn
    const { plan } = await createEngine()
      .add(...(reverse ? modules.toReversed() : modules))
      .build()
    expect(plan.moduleNames).toEqual(['2d', '3d'])
    expect(plan.kinds.get('pipelines')).toBe(coreKinds.pipelines)
    expect(plan.kinds.get('emitter')).toBe(coreKinds.emitter)
    const check = plan.kinds.get('shader')!.check!
    const project = projectView(new Map(), referenceGraph(new Map(), plan.kinds))
    for (const source of ['chalk', 'brick']) expect(check({ source, id: 'wall' }, project)).toEqual([])
    expect(check({ source: 'missing', id: 'wall' }, project)).toHaveLength(1)
  }
})
test('2D and 3D share lighting but a different key cannot reuse its name', async () => {
  const { plan, content } = await createEngine()
    .add(module2D(), module3D({ looks: [createLook(vintage)] }))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 3 })
  simulation.plan.actions.get('weather')!.run(simulation, { atmosphere: 'fog' }, { own: {} })
  expect(simulation.shared(sceneLighting).weather).toEqual({ id: 'fog', strength: 1 })
  await expect(createEngine().add(module2D()).shared(shared('sceneLighting', {})).build()).rejects.toThrow(
    'Duplicate shared name "sceneLighting"',
  )
})

test('an unrelated kind cannot hide behind a shared kind name', async () => {
  await expect(
    createEngine()
      .add(module2D(), {
        name: 'other',
        build(engine) {
          engine.kinds({ ...coreKinds.pipelines })
        },
      })
      .build(),
  ).rejects.toThrow('Duplicate content kind')
})
