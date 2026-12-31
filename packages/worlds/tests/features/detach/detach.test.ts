import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import {
  createEngine,
  createSimulation,
  Events,
  gameStore,
  hostOf,
  observe,
  restoreState,
  serialize,
  step,
  takeEffects,
  type Entity,
} from '@automataframework/core'
import {
  attachTo,
  clips,
  giveFigures,
  placeFigure,
  pose,
  rig,
  spawnFigure,
  stepFigures,
} from '@automataframework/3d/scene'
import { attachedTo3D, followSockets3D, heldSocket3D } from '../../../../3d/src/figure-content/sockets.ts'
import { sprite3D } from '../../../../3d/src/scene/sprite-entity.ts'
import { detachPart3D } from '../../../src/index.ts'
import { chunks } from '../../../src/loose/world.ts'
import { actor, proof } from '../../lib/detachment.ts'

test('detached regions have identical hashes with frames, without frames and after loading', async () => {
  const fixture = new URL('../../lib/detachment.ts', import.meta.url)
  const script = "import {proof} from '" + fixture.href + "'; console.log(JSON.stringify(await proof()))"
  const node = JSON.parse(execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' })) as Awaited<
    ReturnType<typeof proof>
  >
  const bun = await proof()
  expect(node).toEqual(bun)
  expect(bun.off).toHaveLength(120)
  for (const hashes of Object.values(bun)) expect(hashes).toEqual(bun.off)
  const ends = (runs: typeof bun) =>
    Object.fromEntries(Object.entries(runs).map(([name, hashes]) => [name, [hashes[59], hashes[119]]]))
  console.log('Detach hashes at ticks 60 and 120', JSON.stringify({ node: ends(node), bun: ends(bun) }))
}, 60000)

test('each socket and each held item gets one event, including through reentry and a load', async () => {
  const unavailable: string[] = []
  const lost: Entity[] = []
  const builder = createEngine()
    .traits(sprite3D, rig, pose, clips, attachedTo3D, heldSocket3D)
    .systems({ onTick: [(simulation) => stepFigures(simulation.entities), followSockets3D] })
    .observers(
      observe(Events.unavailable, (simulation, event, target) => {
        expect(target).toBe(pilot)
        unavailable.push(event.socket)
        detachPart3D(simulation, event.figure, event.region)
      }),
      observe(Events.lostContact, (_simulation, event, target) => {
        expect(target).toBe(event.item)
        lost.push(event.item)
      }),
    )
  detachPart3D(builder, 'pilot', 'glove')
  detachPart3D(builder, 'pilot', 'glove')
  const { plan, content } = await builder.build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 17 })
  giveFigures(new Map([[actor.id, actor]]), hostOf(simulation.state))
  const pilot = spawnFigure(simulation.entities, actor.id)
  const items = ['grip', 'grip', 'belt'].map((socket) => {
    const item = simulation.spawn(pose)
    attachTo(simulation, item, pilot, socket)
    return item
  })
  step(simulation, [])
  placeFigure(pilot, { position3D: { x: 5, y: 0, z: 0 } })
  step(simulation, [])
  expect(items.map((item) => item.get(pose)!.root[12])).toEqual([1, 1, 6])
  expect(takeEffects(simulation, chunks)).toHaveLength(1)
  const expected = [{ figure: 'pilot', region: 'glove', index: 37 }]
  const saved = structuredClone(serialize(simulation))
  expect(saved.shared?.['worlds:detached']).toStrictEqual(expected)
  expect(restoreState(saved, simulation).ok).toBe(true)
  detachPart3D(simulation, actor.id, 'glove')
  step(simulation, [])
  expect(takeEffects(simulation, chunks)).toEqual([])
  expect(structuredClone(gameStore(simulation, 'worlds:detached')?.get())).toStrictEqual(expected)
  expect(unavailable).toEqual(['grip', 'wrist'])
  expect(lost).toEqual(items.slice(0, 2))
  plan.destroy()
})
