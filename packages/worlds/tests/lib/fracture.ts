import {
  createEngine,
  createSimulation,
  drawFrame,
  hashState,
  openRenderer,
  rendererHost,
  restoreState,
  serialize,
  step,
  type Manifest,
  type QualityLevel,
} from '@automataframework/core'
import { addModel, camera, module3D, plainLook, render } from '../../../3d/src/index.ts'
import { decodeShards, resolveScene, type Scene3D } from '@automataframework/3d/scene'
import { addBody3D, loadPhysics3D, physicsModule3D, worldQuery3D } from '@automataframework/physics'
import { commands3D, drawScene } from '../../../3d/src/draw/commands.ts'
import { loadShards } from '../../../3d/src/stage/shards/shards.ts'
import { breakPiece3D, craftPiece, detachPart3D, readBuiltWorld, type SectorOcclusionIndex } from '../../src/index.ts'
import { loose } from '../../src/loose/world.ts'
import type { rooms } from '../features/occlusion/rooms.ts'

const point = (z: number) => ({ x: 2, y: 1, z })
const size3D = { x: 3, y: 2, z: 0.125 }
const scene: Scene3D = {
  format: 2,
  id: 'room',
  kind: 'scene3D',
  objects: [
    {
      id: 'panel',
      model: 'board',
      position3D: point(10),
      components: { fracture3D: { cells: 64, seed: 17, inside: 'chalk' } },
    },
  ],
}
const manifest: Manifest = {
  format: 1,
  id: 'panel',
  name: 'Panel',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  assets: [],
  content: [
    { id: 'room', kind: 'scene3D', path: 'room.json' },
    { id: 'yard', kind: 'sectors3D', path: 'yard.json' },
  ],
}
const caps = { low: 8, medium: 16, high: 32, ultra: 64 }
export async function proof(data: ReturnType<typeof rooms>, bytes: number[], quality: QualityLevel, browser = false) {
  const world = readBuiltWorld(data, { revision: data.revision, bodies: [] })
  const builder = createEngine().add(physicsModule3D(await loadPhysics3D()))
  if (browser)
    builder.add(module3D({ looks: [plainLook()], scene: 'room' })).systems({
      onPrepare: [(_, renderer) => camera(renderer, { position3D: point(14), target3D: point(10) })],
    })
  else builder.shared(commands3D)
  breakPiece3D(builder)
  detachPart3D(builder)
  let index: SectorOcclusionIndex | undefined
  builder.systems({
    onPrepare: [
      world.prepareOcclusion(
        () => ({ closed: {}, broken: [] }),
        (value) => {
          index = value
        },
      ),
    ],
  })
  const { plan, content } = await builder.build()
  async function run(draw: boolean, reload: boolean) {
    using simulation = createSimulation(plan, content, { players: 1, seed: 11 })
    using renderer = draw
      ? await openRenderer(plan, {
          parent: browser ? document.body : ({} as HTMLElement),
          quality,
          manifest,
          read: async (path) => {
            if (path === 'room.json') return new Blob([JSON.stringify(scene)])
            if (path === 'built/yard/shards.panel.bin') return new Blob([new Uint8Array(bytes)])
            throw Error('Unexpected read ' + path)
          },
        })
      : undefined
    if (renderer) {
      if (browser) {
        const { model } = craftPiece({
          parts: [{ id: 'board', shape: 'box', size3D, position3D: { x: 0, y: 0, z: 0 }, color: '#bd805a' }],
        })
        addModel(renderer, 'board', model)
        renderer.shared(render).fit(320, 180)
      } else {
        const shards = new Map([['panel', decodeShards(new Uint8Array(bytes))]])
        rendererHost(renderer).parts.set(
          Symbol.for('@automataframework/3d/shards'),
          await loadShards(renderer, { meshes: [], shards }, {}),
        )
      }
    }
    addBody3D(simulation, 'panel', { type: 'static', shapes: [{ shape: 'box', size3D }] }, point(10))
    function frame(time: number, broken: boolean, live: boolean) {
      const hash = hashState(simulation)
      const hit = worldQuery3D(simulation).sight(point(8), point(12))
      if ((hit?.body === 'panel') === broken) throw Error('Unexpected collider')
      if (!renderer) return hash
      const commands = renderer.shared(commands3D)
      commands.count = 0
      drawFrame(simulation, renderer, time)
      if (!browser) drawScene(renderer, resolveScene(scene))
      const drawn = commands.pool.slice(0, commands.count)
      if (
        drawn.some(({ shape }) => typeof shape === 'object' && 'asset' in shape && shape.asset === 'board') === broken
      )
        throw Error('Unexpected intact draw')
      const looseParts = renderer.shared(loose).world!
      const limit = caps[quality]
      if (looseParts.bodies.size !== (live ? limit : 0)) throw Error('Unexpected loose body count')
      if (looseParts.bursts.size !== (live ? 64 - limit : 0)) throw Error('Unexpected debris count')
      if (browser && live) {
        if (drawn.filter(({ shape }) => shape === 'box').length !== 64 - limit) throw Error('Missing debris particles')
        if (!drawn.some(({ placement }) => placement.material === 'chalk')) throw Error('Missing shard caps')
      }
      if (index?.visible(point(8), point(12)) !== broken || index.visible(point(4), point(8)))
        throw Error('Incorrect partition or door')
      if (hashState(simulation) !== hash) throw Error('Presentation changed the hash')
      return hash
    }
    async function pixels(state: 'intact' | 'live' | 'restored') {
      if (!renderer || !browser || !reload) return
      const { owner } = await renderer.shared(render).readTargets3D()
      if (state === 'intact' && !owner.includes(1)) throw Error('Missing panel pixels')
      if (state === 'live' && !owner.some((value) => value > 65000)) throw Error('Missing shard pixels')
      if (state === 'restored' && owner.some(Boolean)) throw Error('Unexpected pixels after restore')
    }
    const hashes = [frame(0, false, false)]
    await pixels('intact')
    const intact = structuredClone(serialize(simulation))
    breakPiece3D(simulation, 'panel')
    breakPiece3D(simulation, 'panel')
    step(simulation, [])
    hashes.push(frame(20, true, true))
    await pixels('live')
    const saved = JSON.parse(JSON.stringify(serialize(simulation)))
    if (JSON.stringify(saved.shared['worlds:broken']) !== '["panel"]') throw Error('Missing fact')
    if (reload) {
      if (!restoreState(intact, simulation).ok) throw Error('Cannot reset')
      frame(30, false, false)
      const before = index
      if (!restoreState(saved, simulation).ok) throw Error('Cannot restore')
      if (frame(40, true, false) !== hashes[1] || (renderer && before === index)) throw Error('Stale restore')
      await pixels('restored')
    }
    breakPiece3D(simulation, 'panel')
    for (let tick = 2; tick <= 10; tick++) {
      step(simulation, [])
      hashes.push(frame(20 + tick * 20, true, !reload))
    }
    return hashes
  }
  try {
    const headless = await run(false, false)
    const drawn = await run(true, true)
    const replay = await run(true, false)
    if (JSON.stringify(headless) !== JSON.stringify(drawn) || JSON.stringify(headless) !== JSON.stringify(replay))
      throw Error('Hash mismatch')
    return headless
  } finally {
    plan.destroy()
  }
}
