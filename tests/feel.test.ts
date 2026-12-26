import { expect, test } from 'bun:test'
import {
  createEngine,
  createFeel,
  createSimulation,
  Events,
  gameTick,
  step,
  takeFeedback,
  type Module,
  type FeelTable,
} from '@automataframework/core'
import { module2D } from '@automataframework/2d'
import { module3D, plainLook3D } from '@automataframework/3d'

test('the same feel table runs in a 2D and a 3D game', async () => {
  const table: FeelTable = {
    format: 1,
    kind: 'feel',
    id: 'feel',
    entries: [{ id: 'hit', event: 'hit', hitstopTicks: 2, camera: { trauma: 0.5 } }],
  }
  async function play(stage: Module) {
    const { plan, content } = await createEngine().add(stage, createFeel(table)).build()
    using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
    simulation.trigger(
      Events.hit,
      stage.name === '2d' ? { position2D: { x: 1, y: 2 } } : { position3D: { x: 1, y: 2, z: 3 } },
    )
    for (let index = 0; index < 3; index++) step(simulation, [])
    return [gameTick(simulation), takeFeedback(simulation)]
  }
  const result = await play(module2D())
  expect(result).toEqual([1, [{ type: 'shake', strength: 0.5 }]])
  expect(await play(module3D({ looks: [plainLook3D()] }))).toEqual(result)
})
