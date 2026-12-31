import {
  createEngine,
  createSimulation,
  drawFrame,
  gameStore,
  hashState,
  hostOf,
  openRenderer,
  restoreState,
  serialize,
  step,
} from '@automataframework/core'
import { clips, compose, giveFigures, pose, rig, spawnFigure, type Figure } from '@automataframework/3d/scene'
import { addBody3D, loadPhysics3D, physicsModule3D, physicsStats3D } from '@automataframework/physics'
import { detachPart3D } from '../../src/index.ts'
import { loose } from '../../src/loose/world.ts'

export const origin = { x: 0, y: 0, z: 0 }
export const rotation3D = { ...origin, w: 1 }
const bind = compose(origin)
export const actor: Figure = {
  id: 'pilot',
  model: 'pilot',
  surface: 'mesh',
  clips: new Map(),
  rig: {
    joints: [
      {
        name: 'arm',
        parent: -1,
        position3D: origin,
        rotation3D,
        scale3D: { x: 1, y: 1, z: 1 },
        bind,
        inverseBind: bind,
      },
    ],
  },
  sockets: ['grip', 'wrist', 'belt'].map((id) => ({ id, joint: 'arm', position3D: { x: 1, y: 2, z: 0 }, rotation3D })),
  regions: [
    { id: 'glove', index: 37, sockets: ['grip', 'wrist'] },
    { id: 'pouch', index: 255, sockets: ['belt'] },
  ],
}

export async function proof() {
  const engine = await loadPhysics3D()
  const builder = createEngine().traits(rig, pose, clips).add(physicsModule3D(engine))
  detachPart3D(builder)
  const { plan, content } = await builder.build()
  async function run(draw: boolean, reload: boolean) {
    using simulation = createSimulation(plan, content, { players: 1, seed: 11 })
    using renderer = draw ? await openRenderer(plan, { parent: {} as HTMLElement }) : undefined
    giveFigures(new Map([[actor.id, actor]]), hostOf(simulation.state))
    spawnFigure(simulation.entities, actor.id, { position3D: { x: 2, y: 0, z: 0 } })
    addBody3D(
      simulation,
      'floor',
      { type: 'static', shapes: [{ shape: 'box', size3D: { x: 20, y: 1, z: 20 } }] },
      origin,
    )
    addBody3D(
      simulation,
      'ball',
      { type: 'rigidbody', shapes: [{ shape: 'sphere', radius: 0.1 }] },
      { x: 3, y: 3, z: 0 },
    )
    const hashes: string[] = []
    for (let tick = 1; tick <= 120; tick++) {
      if (tick === 2 || tick === 61) detachPart3D(simulation, actor.id, 'glove')
      step(simulation, [])
      if (renderer) {
        drawFrame(simulation, renderer, tick * 20)
        const world = renderer.shared(loose).world
        if (!world || physicsStats3D(engine).worlds !== 2) throw Error('Expected an independent presentation world')
        if (world.bodies.size !== (tick < 2 || (reload && tick > 60) ? 0 : 1))
          throw Error('Unexpected loose body count')
        if (tick === 2 && world.pose('1').position3D.x !== 3) throw Error('Missed socket')
        if (tick === 40 && world.pose('1').position3D.y >= 2) throw Error('Chunk did not fall')
      }
      if (reload && tick === 60) {
        const hash = hashState(simulation)
        const saved = JSON.parse(JSON.stringify(serialize(simulation)))
        if (!restoreState(saved, simulation).ok || hashState(simulation) !== hash) throw Error('Load changed the hash')
      }
      if (
        tick >= 2 &&
        JSON.stringify(gameStore(simulation, 'worlds:detached')?.get()) !==
          JSON.stringify([{ figure: 'pilot', region: 'glove', index: 37 }])
      )
        throw Error('Lost the saved region')
      hashes.push(hashState(simulation))
    }
    return hashes
  }
  try {
    const off = await run(false, false)
    const on = await run(true, false)
    const restoredOff = await run(false, true)
    const restoredOn = await run(true, true)
    if (physicsStats3D(engine).worlds !== 0) throw Error('A physics world survived teardown')
    return { off, on, restoredOff, restoredOn }
  } finally {
    plan.destroy()
  }
}
