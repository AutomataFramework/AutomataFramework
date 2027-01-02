import {
  createEngine,
  createFeel,
  createSimulation,
  createSimulationHost,
  drawFrame,
  feelParticles,
  gameStore,
  hashState,
  openRenderer,
  restoreState,
  serialize,
  step,
} from '@automataframework/core'
import { clips, pose, rig } from '@automataframework/3d/scene'
import { detachPart3D } from '@automataframework/worlds'
import sample from './index.ts'
import { spawn } from './figure.ts'
import { burst, hit, marks, sparks, strike } from './marks.ts'

export async function replay(enabled: boolean) {
  const builder = createEngine()
    .traits(rig, pose, clips)
    .add(sample)
    .add(createFeel({ format: 1, kind: 'feel', id: 'sample', entries: [] }))
  detachPart3D(builder)
  builder.systems({ onPrepare: [(_, renderer) => burst(renderer, hit)] })
  const { plan, content } = await builder.build()
  const host = createSimulationHost()
  host.flags = { [sparks.id]: enabled }
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement, host })
  const simulation = createSimulation(plan, content, { seed: 23, players: 1 })
  try {
    spawn(simulation)
    drawFrame(simulation, renderer)
    const bursts = feelParticles(renderer).map(({ file }) => file.gpu?.count)
    const hashes: string[] = []
    for (let tick = 1; tick <= 300; tick++) {
      if (tick === 10) strike(simulation, hit)
      step(simulation, [])
      hashes.push(hashState(simulation))
    }
    const saved = JSON.parse(JSON.stringify(serialize(simulation)))
    simulation.shared(marks).set([])
    if (!restoreState(saved, simulation).ok) throw Error('Load failed')
    return {
      hashes,
      bursts,
      marks: simulation.shared(marks).get(),
      detached: gameStore(simulation, 'worlds:detached')?.get(),
    }
  } finally {
    simulation.destroy()
    renderer.destroy()
    host.destroy()
    plan.destroy()
  }
}
