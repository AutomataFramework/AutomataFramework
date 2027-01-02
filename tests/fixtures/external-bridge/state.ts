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
    const reloaded = createSimulation(plan, content, { seed: 23, players: 1 })
    try {
      const initialParts = gameStore(reloaded, 'worlds:detached')?.get()
      if (reloaded.shared(marks).get().length !== 0) throw Error('Fresh simulation has hit marks')
      if (!Array.isArray(initialParts) || initialParts.length !== 0) throw Error('Expected no detached parts')

      if (!restoreState(saved, reloaded).ok) throw Error('Load failed')
      const restoredMarks = reloaded.shared(marks).get()
      const detached = gameStore(reloaded, 'worlds:detached')?.get()
      const [mark] = restoredMarks
      if (restoredMarks.length !== 1 || mark?.x !== hit.x || mark.y !== hit.y || mark.z !== hit.z)
        throw Error('Hit mark was not restored')
      if (
        !Array.isArray(detached) ||
        detached.length !== 1 ||
        detached[0]?.figure !== 'sample-figure' ||
        detached[0].region !== 'sample-arm' ||
        detached[0].index !== 2
      )
        throw Error('Detached arm was not restored')
      return { hashes, bursts, marks: restoredMarks, detached }
    } finally {
      reloaded.destroy()
    }
  } finally {
    simulation.destroy()
    renderer.destroy()
    host.destroy()
    plan.destroy()
  }
}
