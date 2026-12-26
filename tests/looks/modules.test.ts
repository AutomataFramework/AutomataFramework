import { expect, test } from 'bun:test'
import { createEngine, coreKinds } from '@automataframework/core'
import { module2D } from '@automataframework/2d'
import { module3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/3d/vintage'

const shader = (name: string) => ({ name, inputs: [], parameters: [], features: [], build: () => ({ colour: {} }) })
test('both module orders register one pipeline kind and validate shader sources from either dimension', async () => {
  for (const reverse of [false, true]) {
    const modules = [
      module2D({ shaders: [shader('chalk')] }),
      module3D({ looks: [vintageLook3D()], shaders: [shader('brick')] }),
    ]
    // oxlint-disable-next-line no-await-in-loop -- verify each independent plan in turn
    const { plan } = await createEngine()
      .add(...(reverse ? modules.toReversed() : modules))
      .build()
    expect(plan.moduleNames).toEqual(['2d', '3d'])
    expect(plan.kinds.get('pipelines')).toBe(coreKinds.pipelines)
    expect(plan.kinds.get('emitter')).toBe(coreKinds.emitter)
    const check = plan.kinds.get('shader')!.check!
    const project = { file: () => undefined, find: () => undefined }
    for (const source of ['chalk', 'brick']) expect(check({ source, id: 'wall' }, project)).toEqual([])
    expect(check({ source: 'missing', id: 'wall' }, project)).toHaveLength(1)
  }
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
